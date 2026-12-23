import type { Server as HttpServer } from 'node:http';
import { Server } from 'socket.io';
import { forbidden, verifyAccessToken, type Role } from './lib/auth';
import { prisma } from './lib/prisma';
import { AppError } from './modules/menu/menu.errors';
import { kitchenEvents, type TicketCreated, type TicketReady } from './modules/orders/orders.events';
import { checkStation, OrdersService } from './modules/orders/orders.service';
import { parse, ticketQuerySchema } from './modules/orders/orders.validation';

const SCREEN_ROLES: Role[] = ['STATION', 'SHIFT_LEAD', 'HEAD_CHEF', 'ADMINISTRATOR'];

const roomOf = (outletId: string, station: string) => JSON.stringify([outletId, station]);

/**
 * Live tickets for station screens. A screen joins one room, for one station of
 * one kitchen, so it never receives another kitchen's or company's tickets.
 */
export function startRealtime(httpServer: HttpServer): Server {
  const orders = new OrdersService(prisma);
  const io = new Server(httpServer, {
    cors: { origin: process.env.WEB_ORIGIN || 'http://localhost:5173' },
  });

  io.use(async (socket, next) => {
    try {
      const { token, station, outletId } = socket.handshake.auth as Record<string, unknown>;
      const staff = verifyAccessToken(typeof token === 'string' ? token : '');
      if (!SCREEN_ROLES.includes(staff.role)) throw forbidden('Your role is not allowed to do this');

      // A station login uses its own station. Others say which one they want to watch.
      const wanted = parse(ticketQuerySchema, { station: station ?? staff.station, outletId });
      checkStation(staff, wanted.station);
      const kitchen = await orders.resolveOutlet(staff, wanted.outletId);

      await socket.join(roomOf(kitchen, wanted.station));
      socket.data.expiresAt = staff.expiresAt;
      next();
    } catch (error) {
      if (!(error instanceof AppError)) console.error('Live connection failed:', error);
      next(new Error(error instanceof AppError ? error.code : 'INTERNAL_ERROR'));
    }
  });

  io.on('connection', (socket) => {
    // When the token expires, drop the connection. The screen reconnects by itself
    // and must then send a fresh token.
    const timeLeft = (socket.data.expiresAt as Date).getTime() - Date.now();
    const timer = setTimeout(() => socket.conn.close(), Math.max(0, timeLeft));
    socket.on('disconnect', () => clearTimeout(timer));
  });

  const onCreated = ({ outletId, ticket }: TicketCreated) => {
    io.to(roomOf(outletId, ticket.station)).emit('ticket.created', ticket);
  };
  const onReady = ({ outletId, station, ticketId }: TicketReady) => {
    io.to(roomOf(outletId, station)).emit('ticket.ready', { id: ticketId });
  };
  kitchenEvents.on('ticket.created', onCreated);
  kitchenEvents.on('ticket.ready', onReady);
  httpServer.on('close', () => {
    kitchenEvents.off('ticket.created', onCreated);
    kitchenEvents.off('ticket.ready', onReady);
  });

  return io;
}
