import { randomUUID } from 'node:crypto';
import type { OrderStatus, Prisma, PrismaClient } from '../../generated/prisma/client';
import { forbidden, type StaffAuth } from '../../lib/auth';
import { AppError, badRequest, conflict, notFound, unprocessable } from '../menu/menu.errors';
import { getTodayIstDate } from '../menu/menu.normalizers';
import { kitchenEvents } from './orders.events';
import { hashOrderToken, newHandoverCode, newOrderToken, planTickets, promisedTime } from './orders.rules';
import type { CreateOrderInput } from './orders.validation';

const CLOSED: OrderStatus[] = ['HANDED_OVER', 'CANCELLED'];
const BEFORE_READY: OrderStatus[] = ['PLACED', 'ACCEPTED', 'PREPARING', 'READY_TO_PACK'];
const CODE_ATTEMPTS = 5;

const brandSelect = { select: { id: true, name: true, code: true, color: true } } as const;

const orderInclude = {
  brand: brandSelect,
  lines: { orderBy: { dishNameAtOrder: 'asc' } },
} satisfies Prisma.OrderInclude;

const ticketInclude = {
  station: true,
  order: { include: { brand: brandSelect } },
  parts: {
    include: { basePrep: true, orderLine: true },
    orderBy: [{ basePrep: { name: 'asc' } }, { orderLine: { dishNameAtOrder: 'asc' } }],
  },
} satisfies Prisma.TicketInclude;

type OrderRow = Prisma.OrderGetPayload<{ include: typeof orderInclude }>;
type TicketRow = Prisma.TicketGetPayload<{ include: typeof ticketInclude }>;

function toOrderResponse(order: OrderRow) {
  return {
    id: order.id,
    orderNumber: order.orderNumber,
    outletId: order.outletId,
    brand: order.brand,
    source: order.source,
    status: order.status,
    placedAt: order.placedAt,
    promisedAt: order.promisedAt,
    lines: order.lines.map((line) => ({
      id: line.id,
      dishId: line.menuItemId,
      name: line.dishNameAtOrder,
      isVeg: line.isVegAtOrder,
      quantity: line.quantity,
      unitPrice: line.unitPrice,
      lineTotal: line.lineTotal,
    })),
    total: order.total,
  };
}

function toTicketResponse(ticket: TicketRow) {
  return {
    id: ticket.id,
    orderId: ticket.orderId,
    orderNumber: ticket.order.orderNumber,
    station: ticket.station.normalizedName,
    status: ticket.status,
    brand: ticket.order.brand,
    placedAt: ticket.order.placedAt,
    promisedAt: ticket.order.promisedAt,
    readyAt: ticket.readyAt,
    parts: ticket.parts.map((part) => ({
      id: part.id,
      basePrepId: part.basePrepId,
      baseName: part.basePrep.name,
      dishName: part.orderLine.dishNameAtOrder,
      quantity: part.quantity,
    })),
  };
}
export type TicketResponse = ReturnType<typeof toTicketResponse>;

export class OrdersService {
  constructor(private prisma: PrismaClient) {}

  /** Places a website order: checks it, prices it, and sends the work to the stations. */
  async placeOrder(input: CreateOrderInput) {
    // Two orders can pick the same free code at the same moment. The database
    // refuses the second one, and we try again with a new code.
    for (let attempt = 1; ; attempt++) {
      try {
        return await this.tryPlaceOrder(input);
      } catch (error) {
        const isDuplicate = (error as { code?: string } | null)?.code === 'P2002';
        if (!isDuplicate || attempt >= CODE_ATTEMPTS) throw error;
      }
    }
  }

  private async tryPlaceOrder(input: CreateOrderInput) {
    const orderToken = newOrderToken();

    // One transaction: the order, its lines and its tickets are all saved, or none are.
    const { order, tickets } = await this.prisma.$transaction(async (tx) => {
      // A guest has no login, so the company comes from the kitchen they order from.
      const outlet = await tx.outlet.findFirst({ where: { id: input.outletId, isActive: true } });
      if (!outlet) throw notFound('Kitchen not found');
      const { organizationId } = outlet;

      const brand = await tx.brand.findFirst({
        where: { id: input.brandId, organizationId, isActive: true },
      });
      if (!brand) throw notFound('Brand not found');

      const dishes = await this.loadDishes(tx, input, organizationId, brand.id);

      const placedAt = new Date();
      const lines = input.lines.map(({ dishId, quantity }) => {
        const dish = dishes.get(dishId)!;
        const unitPrice = dish.outlets[0].price ?? dish.priceOwnSite;
        return { id: randomUUID(), dish, quantity, unitPrice, lineTotal: unitPrice * quantity };
      });

      const openOrders = await tx.order.findMany({
        where: { outletId: outlet.id, status: { notIn: CLOSED } },
        select: { handoverCode: true },
      });

      const created = await tx.order.create({
        data: {
          organizationId,
          outletId: outlet.id,
          brandId: brand.id,
          source: input.source,
          handoverCode: newHandoverCode(new Set(openOrders.map((o) => o.handoverCode))),
          guestTokenHash: hashOrderToken(orderToken),
          total: lines.reduce((sum, line) => sum + line.lineTotal, 0),
          placedAt,
          promisedAt: promisedTime(placedAt, lines.map((line) => line.dish.prepTime)),
          lines: {
            create: lines.map((line) => ({
              id: line.id,
              menuItemId: line.dish.id,
              dishNameAtOrder: line.dish.name,
              isVegAtOrder: line.dish.isVeg,
              quantity: line.quantity,
              unitPrice: line.unitPrice,
              lineTotal: line.lineTotal,
            })),
          },
          events: { create: { to: 'PLACED', at: placedAt } },
        },
        include: orderInclude,
      });

      const plan = planTickets(
        lines.map((line) => ({
          orderLineId: line.id,
          quantity: line.quantity,
          bases: line.dish.dishBases.map(({ basePrep }) => ({
            basePrepId: basePrep.id,
            stationId: basePrep.stationId,
          })),
        }))
      );

      const createdTickets: TicketRow[] = [];
      for (const [stationId, parts] of plan) {
        createdTickets.push(
          await tx.ticket.create({
            data: {
              organizationId,
              outletId: outlet.id,
              orderId: created.id,
              stationId,
              parts: { create: parts },
            },
            include: ticketInclude,
          })
        );
      }

      return { order: created, tickets: createdTickets };
    });

    // Tell the screens only after everything is safely saved.
    for (const ticket of tickets) {
      kitchenEvents.emit('ticket.created', { outletId: order.outletId, ticket: toTicketResponse(ticket) });
    }

    return { ...toOrderResponse(order), handoverCode: order.handoverCode, orderToken };
  }

  /** Finds the ordered dishes and refuses any that cannot be sold at this kitchen now. */
  private async loadDishes(
    tx: Prisma.TransactionClient,
    input: CreateOrderInput,
    organizationId: string,
    brandId: string
  ) {
    const dishIds = input.lines.map((line) => line.dishId);
    const found = await tx.menuItem.findMany({
      where: { id: { in: dishIds }, organizationId, isActive: true },
      include: {
        outlets: { where: { outletId: input.outletId, isAvailable: true } },
        dishBases: { include: { basePrep: true } },
      },
    });
    const dishes = new Map(found.map((dish) => [dish.id, dish]));

    const missing = dishIds.filter((id) => !dishes.has(id));
    if (missing.length > 0) throw notFound('Dish not found');

    const otherBrand = found.filter((dish) => dish.brandId !== brandId).map((dish) => dish.id);
    if (otherBrand.length > 0) {
      throw unprocessable('MIXED_BRANDS', 'All dishes in an order must belong to one brand', {
        dishIds: otherBrand,
      });
    }

    const stoppedBrand = await tx.outletBrand.findFirst({
      where: { outletId: input.outletId, brandId, stoppedForDate: getTodayIstDate() },
    });
    const soldOut = await tx.outletBaseStatus.findMany({
      where: { outletId: input.outletId, soldOut: true },
      select: { basePrepId: true },
    });
    const soldOutBases = new Set(soldOut.map((status) => status.basePrepId));

    const unavailable = found
      .filter(
        (dish) =>
          stoppedBrand !== null ||
          !dish.isLive ||
          dish.outlets.length === 0 ||
          dish.dishBases.length === 0 || // no base means no station could cook it
          dish.dishBases.some(({ basePrep }) => !basePrep.isActive || soldOutBases.has(basePrep.id))
      )
      .map((dish) => dish.id);
    if (unavailable.length > 0) {
      throw new AppError(409, 'DISH_NOT_AVAILABLE', 'Some dishes are not available now', {
        dishIds: unavailable,
      });
    }

    return dishes;
  }

  /** A guest opens their own order with the secret token they got when ordering. */
  async getOrderForGuest(orderId: string, orderToken: string) {
    const order = await this.prisma.order.findFirst({
      where: { id: orderId, guestTokenHash: hashOrderToken(orderToken) },
      include: orderInclude,
    });
    if (!order) throw notFound('Order not found');
    return { ...toOrderResponse(order), handoverCode: order.handoverCode };
  }

  /** Staff see orders of their own kitchen. The handover code is never shown to them. */
  async getOrderForStaff(orderId: string, staff: StaffAuth) {
    const order = await this.prisma.order.findFirst({
      where: { id: orderId, ...staffScope(staff) },
      include: orderInclude,
    });
    if (!order) throw notFound('Order not found');
    return toOrderResponse(order);
  }

  /** Open tickets of one station, earliest promised time first. */
  async getOpenTickets(staff: StaffAuth, station: string, requestedOutletId?: string) {
    const outletId = await this.resolveOutlet(staff, requestedOutletId);
    checkStation(staff, station);

    const tickets = await this.prisma.ticket.findMany({
      where: {
        organizationId: staff.organizationId,
        outletId,
        status: 'OPEN',
        station: { normalizedName: station },
        order: { status: { notIn: CLOSED } },
      },
      include: ticketInclude,
      orderBy: [{ order: { promisedAt: 'asc' } }, { order: { orderNumber: 'asc' } }],
    });
    return tickets.map(toTicketResponse);
  }

  /** The cook finished a ticket. When it was the last one, the order is ready to pack. */
  async markTicketReady(ticketId: string, staff: StaffAuth) {
    const result = await this.prisma.$transaction(async (tx) => {
      const where = { id: ticketId, ...staffScope(staff) };
      const found = await tx.ticket.findFirst({ where, include: { station: true } });
      if (!found) throw notFound('Ticket not found');
      const station = found.station.normalizedName;
      checkStation(staff, station);

      // Lock the order, so two stations finishing together are handled one after the other.
      await tx.$queryRaw`SELECT "id" FROM "Order" WHERE "id" = ${found.orderId} FOR UPDATE`;
      const ticket = await tx.ticket.findUniqueOrThrow({ where: { id: ticketId }, include: { order: true } });
      const { order } = ticket;

      // The same request again gives the same answer and changes nothing.
      if (ticket.status === 'READY') {
        return { ticket, orderStatus: order.status, station, changed: false };
      }
      if (order.status === 'CANCELLED') throw conflict('ORDER_CANCELLED', 'This order was cancelled');

      const readyAt = new Date();
      const updated = await tx.ticket.update({
        where: { id: ticketId },
        data: { status: 'READY', readyAt, readyBy: staff.userId },
      });

      const stillOpen = await tx.ticket.count({ where: { orderId: order.id, status: 'OPEN' } });
      const current = BEFORE_READY.indexOf(order.status);
      if (stillOpen > 0 || current === -1) {
        return { ticket: updated, orderStatus: order.status, station, changed: true };
      }

      // Record every step up to READY_TO_PACK, so the history has no gaps.
      for (let i = current; i < BEFORE_READY.length - 1; i++) {
        await tx.orderEvent.create({
          data: {
            organizationId: order.organizationId,
            orderId: order.id,
            from: BEFORE_READY[i],
            to: BEFORE_READY[i + 1],
            at: new Date(readyAt.getTime() + (i - current)), // 1 ms apart keeps them in order
            by: staff.userId,
            note: 'Recorded when the last ticket was ready',
          },
        });
      }
      await tx.order.update({ where: { id: order.id }, data: { status: 'READY_TO_PACK' } });
      return { ticket: updated, orderStatus: 'READY_TO_PACK' as OrderStatus, station, changed: true };
    });

    const { ticket, orderStatus, station, changed } = result;
    if (changed) {
      kitchenEvents.emit('ticket.ready', { outletId: ticket.outletId, station, ticketId: ticket.id });
    }
    return {
      id: ticket.id,
      status: ticket.status,
      readyAt: ticket.readyAt,
      orderId: ticket.orderId,
      orderStatus,
    };
  }

  /** Which kitchen a staff member is asking about. Another company's kitchen is "not found". */
  async resolveOutlet(staff: StaffAuth, requestedOutletId?: string): Promise<string> {
    if (!staff.allOutlets) {
      const own = ownOutlet(staff);
      if (requestedOutletId && requestedOutletId !== own) throw notFound('Kitchen not found');
      return own;
    }
    if (!requestedOutletId) throw badRequest('OUTLET_REQUIRED', 'Choose a kitchen with outletId');
    const outlet = await this.prisma.outlet.findFirst({
      where: { id: requestedOutletId, organizationId: staff.organizationId, isActive: true },
    });
    if (!outlet) throw notFound('Kitchen not found');
    return outlet.id;
  }
}

function ownOutlet(staff: StaffAuth): string {
  if (!staff.outletId) throw forbidden('Your login is not linked to a kitchen');
  return staff.outletId;
}

/** Limits a search to the staff member's company, and to their kitchen if they have only one. */
function staffScope(staff: StaffAuth) {
  return {
    organizationId: staff.organizationId,
    ...(staff.allOutlets ? {} : { outletId: ownOutlet(staff) }),
  };
}

/** A station login may only use its own station's screen. */
export function checkStation(staff: StaffAuth, station: string): void {
  if (staff.role === 'STATION' && staff.station !== station) {
    throw forbidden('This is another station');
  }
}
