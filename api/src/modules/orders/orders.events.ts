import { EventEmitter } from 'node:events';
import type { TicketResponse } from './orders.service';

/**
 * Connects orders to live screens. The order code announces what happened,
 * and src/realtime.ts sends it to the right screens.
 */
export interface TicketCreated {
  outletId: string;
  ticket: TicketResponse;
}

export interface TicketReady {
  outletId: string;
  station: string;
  ticketId: string;
}

export const kitchenEvents = new EventEmitter<{
  'ticket.created': [TicketCreated];
  'ticket.ready': [TicketReady];
}>();
