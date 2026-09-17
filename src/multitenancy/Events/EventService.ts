// ============================================================
// PDFWorld Multi-Tenant - Event Service
// ============================================================

import { v4 as uuidv4 } from 'uuid';
import { TenantEvent, TenantEventType } from '../types';

type EventHandler = (event: TenantEvent) => void | Promise<void>;

export class EventService {
  private events: Map<string, TenantEvent> = new Map();
  private handlers: Map<TenantEventType, EventHandler[]> = new Map();

  async emit(
    type: TenantEventType,
    organizationId: string,
    userId: string,
    data: Record<string, unknown> = {}
  ): Promise<TenantEvent> {
    const id = uuidv4();

    const event: TenantEvent = {
      id,
      type,
      organizationId,
      userId,
      data,
      timestamp: new Date(),
    };

    this.events.set(id, event);
    await this.processEvent(event);
    return event;
  }

  private async processEvent(event: TenantEvent): Promise<void> {
    const handlers = this.handlers.get(event.type) || [];
    for (const handler of handlers) {
      try {
        await handler(event);
      } catch (error) {
        console.error(`Error processing event ${event.type}:`, error);
      }
    }
  }

  on(type: TenantEventType, handler: EventHandler): void {
    const handlers = this.handlers.get(type) || [];
    handlers.push(handler);
    this.handlers.set(type, handlers);
  }

  off(type: TenantEventType, handler: EventHandler): void {
    const handlers = this.handlers.get(type) || [];
    const index = handlers.indexOf(handler);
    if (index > -1) {
      handlers.splice(index, 1);
    }
  }

  async getEvent(id: string): Promise<TenantEvent | undefined> {
    return this.events.get(id);
  }

  async getEventsByOrganization(
    organizationId: string,
    limit?: number,
    offset?: number
  ): Promise<TenantEvent[]> {
    let events = Array.from(this.events.values())
      .filter((event) => event.organizationId === organizationId)
      .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());

    if (offset !== undefined) {
      events = events.slice(offset, offset + (limit || 10));
    } else if (limit) {
      events = events.slice(0, limit);
    }

    return events;
  }

  async getEventsByType(
    type: TenantEventType,
    organizationId: string,
    limit?: number
  ): Promise<TenantEvent[]> {
    return Array.from(this.events.values())
      .filter(
        (event) =>
          event.type === type && event.organizationId === organizationId
      )
      .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())
      .slice(0, limit || 10);
  }

  async getRecentEvents(
    organizationId: string,
    hours: number = 24
  ): Promise<TenantEvent[]> {
    const cutoffDate = new Date(Date.now() - hours * 60 * 60 * 1000);
    return Array.from(this.events.values())
      .filter(
        (event) =>
          event.organizationId === organizationId &&
          event.timestamp >= cutoffDate
      )
      .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
  }

  async getEventStats(organizationId: string): Promise<{
    total: number;
    last24Hours: number;
    last7Days: number;
    byType: Record<string, number>;
  }> {
    const events = await this.getEventsByOrganization(organizationId);
    const now = new Date();
    const last24Hours = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const last7Days = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

    const byType: Record<string, number> = {};
    for (const event of events) {
      byType[event.type] = (byType[event.type] || 0) + 1;
    }

    return {
      total: events.length,
      last24Hours: events.filter((e) => e.timestamp >= last24Hours).length,
      last7Days: events.filter((e) => e.timestamp >= last7Days).length,
      byType,
    };
  }

  async deleteOldEvents(olderThanDays: number): Promise<number> {
    const cutoffDate = new Date(
      Date.now() - olderThanDays * 24 * 60 * 60 * 1000
    );
    let count = 0;

    for (const [id, event] of this.events.entries()) {
      if (event.timestamp < cutoffDate) {
        this.events.delete(id);
        count++;
      }
    }

    return count;
  }
}

export const eventService = new EventService();
