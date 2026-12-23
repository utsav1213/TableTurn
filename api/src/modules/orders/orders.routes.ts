import { Router } from 'express';
import { prisma } from '../../lib/prisma';
import { readStaff, requireRole, type StaffAuth } from '../../lib/auth';
import { unauthorized } from '../menu/menu.errors';
import { OrdersService } from './orders.service';
import { createOrderSchema, parse, ticketQuerySchema } from './orders.validation';

const orders = new OrdersService(prisma);

export const orderRoutes = Router();

orderRoutes.post('/', async (req, res) => {
  const order = await orders.placeOrder(parse(createOrderSchema, req.body));
  res.status(201).json({ success: true, data: order });
});

orderRoutes.get('/:id', async (req, res) => {
  const orderToken = req.header('x-order-token');
  if (orderToken) {
    res.json({ success: true, data: await orders.getOrderForGuest(req.params.id, orderToken) });
    return;
  }
  const staff = readStaff(req);
  if (!staff) throw unauthorized();
  res.json({ success: true, data: await orders.getOrderForStaff(req.params.id, staff) });
});

export const kitchenRoutes = Router();

kitchenRoutes.get(
  '/tickets',
  requireRole('STATION', 'SHIFT_LEAD', 'HEAD_CHEF', 'ADMINISTRATOR'),
  async (req, res) => {
    const { station, outletId } = parse(ticketQuerySchema, req.query);
    const tickets = await orders.getOpenTickets(res.locals.auth as StaffAuth, station, outletId);
    res.json({ success: true, data: tickets, count: tickets.length });
  }
);

kitchenRoutes.post(
  '/tickets/:id/ready',
  requireRole('STATION', 'SHIFT_LEAD', 'HEAD_CHEF'),
  async (req, res) => {
    const ticket = await orders.markTicketReady(req.params.id as string, res.locals.auth as StaffAuth);
    res.json({ success: true, data: ticket });
  }
);
