// ============================================================
// PDFWorld Multi-Tenant - Audit Service
// ============================================================

import { v4 as uuidv4 } from 'uuid';
import { AuditLog, AuditAction, AuditQuery } from '../types';

export class AuditService {
  private logs: Map<string, AuditLog> = new Map();

  async log(params: {
    organizationId: string;
    userId: string;
    action: AuditAction;
    resourceType: string;
    resourceId?: string;
    details?: Record<string, unknown>;
    ipAddress?: string;
    userAgent?: string;
  }): Promise<AuditLog> {
    const id = uuidv4();

    const auditLog: AuditLog = {
      id,
      organizationId: params.organizationId,
      userId: params.userId,
      action: params.action,
      resourceType: params.resourceType,
      resourceId: params.resourceId,
      details: params.details || {},
      ipAddress: params.ipAddress,
      userAgent: params.userAgent,
      timestamp: new Date(),
    };

    this.logs.set(id, auditLog);
    return auditLog;
  }

  async getLog(id: string): Promise<AuditLog | undefined> {
    return this.logs.get(id);
  }

  async queryLogs(query: AuditQuery): Promise<AuditLog[]> {
    let logs = Array.from(this.logs.values());

    if (query.organizationId) {
      logs = logs.filter((log) => log.organizationId === query.organizationId);
    }

    if (query.userId) {
      logs = logs.filter((log) => log.userId === query.userId);
    }

    if (query.action) {
      logs = logs.filter((log) => log.action === query.action);
    }

    if (query.resourceType) {
      logs = logs.filter((log) => log.resourceType === query.resourceType);
    }

    if (query.startDate) {
      logs = logs.filter((log) => log.timestamp >= query.startDate!);
    }

    if (query.endDate) {
      logs = logs.filter((log) => log.timestamp <= query.endDate!);
    }

    logs.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());

    if (query.offset !== undefined) {
      logs = logs.slice(query.offset, query.offset + (query.limit || 10));
    } else if (query.limit) {
      logs = logs.slice(0, query.limit);
    }

    return logs;
  }

  async getLogsByOrganization(
    organizationId: string,
    limit?: number,
    offset?: number
  ): Promise<AuditLog[]> {
    return this.queryLogs({
      organizationId,
      limit,
      offset,
    });
  }

  async getLogsByUser(
    userId: string,
    organizationId: string,
    limit?: number
  ): Promise<AuditLog[]> {
    return this.queryLogs({
      organizationId,
      userId,
      limit,
    });
  }

  async getLogsByAction(
    action: AuditAction,
    organizationId: string,
    limit?: number
  ): Promise<AuditLog[]> {
    return this.queryLogs({
      organizationId,
      action,
      limit,
    });
  }

  async getLogsByResource(
    resourceType: string,
    organizationId: string,
    limit?: number
  ): Promise<AuditLog[]> {
    return this.queryLogs({
      organizationId,
      resourceType,
      limit,
    });
  }

  async getRecentLogs(
    organizationId: string,
    hours: number = 24
  ): Promise<AuditLog[]> {
    const startDate = new Date(Date.now() - hours * 60 * 60 * 1000);
    return this.queryLogs({
      organizationId,
      startDate,
    });
  }

  async getAuditStats(organizationId: string): Promise<{
    totalLogs: number;
    logsToday: number;
    logsThisWeek: number;
    logsThisMonth: number;
    topActions: { action: AuditAction; count: number }[];
    topUsers: { userId: string; count: number }[];
  }> {
    const allLogs = await this.getLogsByOrganization(organizationId);
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const weekStart = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

    const actionCounts = new Map<AuditAction, number>();
    const userCounts = new Map<string, number>();

    for (const log of allLogs) {
      actionCounts.set(log.action, (actionCounts.get(log.action) || 0) + 1);
      userCounts.set(log.userId, (userCounts.get(log.userId) || 0) + 1);
    }

    const topActions = Array.from(actionCounts.entries())
      .map(([action, count]) => ({ action, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    const topUsers = Array.from(userCounts.entries())
      .map(([userId, count]) => ({ userId, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    return {
      totalLogs: allLogs.length,
      logsToday: allLogs.filter((log) => log.timestamp >= todayStart).length,
      logsThisWeek: allLogs.filter((log) => log.timestamp >= weekStart).length,
      logsThisMonth: allLogs.filter((log) => log.timestamp >= monthStart).length,
      topActions,
      topUsers,
    };
  }

  async exportLogs(
    organizationId: string,
    format: 'json' | 'csv' = 'json'
  ): Promise<string> {
    const logs = await this.getLogsByOrganization(organizationId);

    if (format === 'json') {
      return JSON.stringify(logs, null, 2);
    }

    const headers = [
      'id',
      'organizationId',
      'userId',
      'action',
      'resourceType',
      'resourceId',
      'timestamp',
      'ipAddress',
    ];

    const rows = logs.map((log) => [
      log.id,
      log.organizationId,
      log.userId,
      log.action,
      log.resourceType,
      log.resourceId || '',
      log.timestamp.toISOString(),
      log.ipAddress || '',
    ]);

    return [headers.join(','), ...rows.map((row) => row.join(','))].join('\n');
  }

  async deleteOldLogs(
    organizationId: string,
    olderThanDays: number
  ): Promise<number> {
    const cutoffDate = new Date(
      Date.now() - olderThanDays * 24 * 60 * 60 * 1000
    );
    let count = 0;

    for (const [id, log] of this.logs.entries()) {
      if (
        log.organizationId === organizationId &&
        log.timestamp < cutoffDate
      ) {
        this.logs.delete(id);
        count++;
      }
    }

    return count;
  }
}

export const auditService = new AuditService();
