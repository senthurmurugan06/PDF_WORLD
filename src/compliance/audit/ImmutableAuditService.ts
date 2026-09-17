// ============================================================
// PDFWorld Compliance - Immutable Audit Service
// ============================================================

import { v4 as uuidv4 } from 'uuid';
import { createHash } from 'crypto';
import {
  AuditLogEntry,
  ImmutableAuditLog,
  AuditQuery,
  AuditStats,
  AuditCategory,
  AuditEventType,
} from '../types';

export class ImmutableAuditService {
  private logs: Map<string, ImmutableAuditLog> = new Map();
  private lastHash: string = '0'.repeat(64);

  async record(params: {
    organizationId: string;
    userId: string;
    category: AuditCategory;
    eventType: AuditEventType;
    resourceType: string;
    resourceId?: string;
    details?: Record<string, unknown>;
    ipAddress?: string;
    userAgent?: string;
    sessionId?: string;
  }): Promise<ImmutableAuditLog> {
    const id = uuidv4();
    const timestamp = new Date();

    const entry: AuditLogEntry = {
      id,
      organizationId: params.organizationId,
      userId: params.userId,
      category: params.category,
      eventType: params.eventType,
      resourceType: params.resourceType,
      resourceId: params.resourceId,
      details: params.details || {},
      ipAddress: params.ipAddress,
      userAgent: params.userAgent,
      sessionId: params.sessionId,
      timestamp,
      hash: '',
      previousHash: this.lastHash,
      version: 1,
    };

    entry.hash = this.calculateHash(entry);

    const immutableLog: ImmutableAuditLog = {
      id,
      entry,
      hash: entry.hash,
      previousHash: this.lastHash,
      timestamp,
      verified: true,
    };

    this.logs.set(id, immutableLog);
    this.lastHash = entry.hash;

    return immutableLog;
  }

  async query(query: AuditQuery): Promise<ImmutableAuditLog[]> {
    let logs = Array.from(this.logs.values());

    if (query.organizationId) {
      logs = logs.filter((log) => log.entry.organizationId === query.organizationId);
    }

    if (query.userId) {
      logs = logs.filter((log) => log.entry.userId === query.userId);
    }

    if (query.category) {
      logs = logs.filter((log) => log.entry.category === query.category);
    }

    if (query.eventType) {
      logs = logs.filter((log) => log.entry.eventType === query.eventType);
    }

    if (query.resourceType) {
      logs = logs.filter((log) => log.entry.resourceType === query.resourceType);
    }

    if (query.resourceId) {
      logs = logs.filter((log) => log.entry.resourceId === query.resourceId);
    }

    if (query.startDate) {
      logs = logs.filter((log) => log.timestamp >= query.startDate!);
    }

    if (query.endDate) {
      logs = logs.filter((log) => log.timestamp <= query.endDate!);
    }

    logs.sort((a, b) => {
      const sortField = query.sortBy || 'timestamp';
      const order = query.sortOrder === 'asc' ? 1 : -1;
      if (sortField === 'timestamp') {
        return (b.timestamp.getTime() - a.timestamp.getTime()) * order;
      }
      return 0;
    });

    if (query.offset !== undefined) {
      logs = logs.slice(query.offset, query.offset + (query.limit || 10));
    } else if (query.limit) {
      logs = logs.slice(0, query.limit);
    }

    return logs;
  }

  async verifyIntegrity(logId: string): Promise<boolean> {
    const log = this.logs.get(logId);
    if (!log) return false;

    const calculatedHash = this.calculateHash(log.entry);
    if (calculatedHash !== log.hash) return false;

    const previousLog = Array.from(this.logs.values()).find(
      (l) => l.hash === log.previousHash
    );

    if (previousLog) {
      return previousLog.entry.hash === log.previousHash;
    }

    return log.previousHash === '0'.repeat(64);
  }

  async verifyChainIntegrity(organizationId: string): Promise<{
    valid: boolean;
    brokenAt?: string;
    totalVerified: number;
  }> {
    const logs = await this.query({ organizationId, sortBy: 'timestamp', sortOrder: 'asc' });

    for (let i = 0; i < logs.length; i++) {
      const log = logs[i];
      const isValid = await this.verifyIntegrity(log.id);

      if (!isValid) {
        return {
          valid: false,
          brokenAt: log.id,
          totalVerified: i,
        };
      }
    }

    return {
      valid: true,
      totalVerified: logs.length,
    };
  }

  async getStats(organizationId: string): Promise<AuditStats> {
    const logs = await this.query({ organizationId });

    const eventsByCategory: Record<AuditCategory, number> = {} as any;
    const eventsByType: Record<string, number> = {};
    const eventsByUser: Record<string, number> = {};
    const eventsByResource: Record<string, number> = {};

    for (const log of logs) {
      eventsByCategory[log.entry.category] = (eventsByCategory[log.entry.category] || 0) + 1;
      eventsByType[log.entry.eventType] = (eventsByType[log.entry.eventType] || 0) + 1;
      eventsByUser[log.entry.userId] = (eventsByUser[log.entry.userId] || 0) + 1;
      eventsByResource[log.entry.resourceType] = (eventsByResource[log.entry.resourceType] || 0) + 1;
    }

    const now = new Date();
    const dayMs = 24 * 60 * 60 * 1000;
    const daysSinceFirst = logs.length > 0
      ? Math.max(1, (now.getTime() - logs[0].timestamp.getTime()) / dayMs)
      : 1;

    const hourCounts: number[] = new Array(24).fill(0);
    for (const log of logs) {
      hourCounts[log.timestamp.getHours()]++;
    }

    return {
      totalEvents: logs.length,
      eventsByCategory,
      eventsByType,
      eventsByUser,
      eventsByResource,
      averageEventsPerDay: logs.length / daysSinceFirst,
      peakActivityHour: hourCounts.indexOf(Math.max(...hourCounts)),
    };
  }

  async exportLogs(organizationId: string, format: 'json' | 'csv'): Promise<string> {
    const logs = await this.query({ organizationId });

    if (format === 'json') {
      return JSON.stringify(
        logs.map((l) => l.entry),
        null,
        2
      );
    }

    const headers = [
      'id',
      'timestamp',
      'userId',
      'category',
      'eventType',
      'resourceType',
      'resourceId',
      'ipAddress',
      'hash',
    ];

    const rows = logs.map((l) => [
      l.entry.id,
      l.timestamp.toISOString(),
      l.entry.userId,
      l.entry.category,
      l.entry.eventType,
      l.entry.resourceType,
      l.entry.resourceId || '',
      l.entry.ipAddress || '',
      l.hash,
    ]);

    return [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  }

  async getTimeline(organizationId: string, hours: number = 24): Promise<{
    timestamp: Date;
    count: number;
    events: AuditEventType[];
  }[]> {
    const cutoff = new Date(Date.now() - hours * 60 * 60 * 1000);
    const logs = await this.query({ organizationId, startDate: cutoff });

    const timelineMap = new Map<string, { count: number; events: Set<AuditEventType> }>();

    for (const log of logs) {
      const hour = log.timestamp.toISOString().slice(0, 13);
      const existing = timelineMap.get(hour) || { count: 0, events: new Set() };
      existing.count++;
      existing.events.add(log.entry.eventType);
      timelineMap.set(hour, existing);
    }

    return Array.from(timelineMap.entries())
      .map(([hour, data]) => ({
        timestamp: new Date(hour),
        count: data.count,
        events: Array.from(data.events),
      }))
      .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
  }

  private calculateHash(entry: AuditLogEntry): string {
    const data = JSON.stringify({
      id: entry.id,
      organizationId: entry.organizationId,
      userId: entry.userId,
      eventType: entry.eventType,
      resourceType: entry.resourceType,
      resourceId: entry.resourceId,
      timestamp: entry.timestamp.toISOString(),
      previousHash: entry.previousHash,
    });

    return createHash('sha256').update(data).digest('hex');
  }
}

export const createImmutableAuditService = (): ImmutableAuditService => {
  return new ImmutableAuditService();
};
