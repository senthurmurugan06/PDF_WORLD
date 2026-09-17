/**
 * Storage Logger
 *
 * Logs storage operations, downloads, cleanup, and audit events.
 */

import type { AuditEntry, AuditAction } from './StorageTypes';

// ── Log Levels ──────────────────────────────────────────────────

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

// ── Storage Logger ──────────────────────────────────────────────

export class StorageLogger {
  private minLevel: LogLevel;
  private auditLog: AuditEntry[] = [];
  private maxAuditLogSize = 10000;

  constructor(options?: { minLevel?: LogLevel }) {
    this.minLevel = options?.minLevel ?? 'info';
  }

  /**
   * Get log level weight
   */
  private getLevelWeight(level: LogLevel): number {
    const weights: Record<LogLevel, number> = {
      debug: 0,
      info: 1,
      warn: 2,
      error: 3,
    };
    return weights[level];
  }

  /**
   * Should log
   */
  private shouldLog(level: LogLevel): boolean {
    return this.getLevelWeight(level) >= this.getLevelWeight(this.minLevel);
  }

  /**
   * Format log message
   */
  private formatMessage(level: LogLevel, message: string, context?: Record<string, unknown>): string {
    const timestamp = new Date().toISOString();
    const contextStr = context ? ` ${JSON.stringify(context)}` : '';
    return `[${timestamp}] [${level.toUpperCase()}] ${message}${contextStr}`;
  }

  /**
   * Debug log
   */
  debug(message: string, context?: Record<string, unknown>): void {
    if (this.shouldLog('debug')) {
      console.debug(this.formatMessage('debug', message, context));
    }
  }

  /**
   * Info log
   */
  info(message: string, context?: Record<string, unknown>): void {
    if (this.shouldLog('info')) {
      console.info(this.formatMessage('info', message, context));
    }
  }

  /**
   * Warn log
   */
  warn(message: string, context?: Record<string, unknown>): void {
    if (this.shouldLog('warn')) {
      console.warn(this.formatMessage('warn', message, context));
    }
  }

  /**
   * Error log
   */
  error(message: string, context?: Record<string, unknown>): void {
    if (this.shouldLog('error')) {
      console.error(this.formatMessage('error', message, context));
    }
  }

  /**
   * Log storage operation
   */
  logOperation(
    operation: string,
    fileId: string,
    success: boolean,
    details?: Record<string, unknown>
  ): void {
    const level: LogLevel = success ? 'info' : 'error';
    this[level](`Storage operation: ${operation}`, {
      fileId,
      success,
      ...details,
    });
  }

  /**
   * Log download operation
   */
  logDownload(
    fileId: string,
    userId: string,
    success: boolean,
    details?: Record<string, unknown>
  ): void {
    const level: LogLevel = success ? 'info' : 'error';
    this[level](`Download operation`, {
      fileId,
      userId,
      success,
      ...details,
    });
  }

  /**
   * Log cleanup operation
   */
  logCleanup(
    filesDeleted: number,
    sizeFreed: number,
    durationMs: number,
    errors: string[]
  ): void {
    const level: LogLevel = errors.length > 0 ? 'warn' : 'info';
    this[level](`Cleanup operation`, {
      filesDeleted,
      sizeFreed,
      durationMs,
      errors: errors.length,
    });
  }

  /**
   * Log cache operation
   */
  logCache(
    operation: 'hit' | 'miss' | 'evict' | 'clear',
    key: string,
    details?: Record<string, unknown>
  ): void {
    this.debug(`Cache ${operation}`, { key, ...details });
  }

  /**
   * Log provider activity
   */
  logProvider(
    provider: string,
    operation: string,
    success: boolean,
    details?: Record<string, unknown>
  ): void {
    const level: LogLevel = success ? 'debug' : 'error';
    this[level](`Provider ${provider}: ${operation}`, {
      success,
      ...details,
    });
  }

  /**
   * Log performance
   */
  logPerformance(
    operation: string,
    durationMs: number,
    details?: Record<string, unknown>
  ): void {
    const level: LogLevel = durationMs > 5000 ? 'warn' : 'debug';
    this[level](`Performance: ${operation}`, {
      durationMs,
      ...details,
    });
  }

  /**
   * Record audit entry
   */
  recordAudit(params: {
    fileId: string;
    jobId: string | null;
    userId: string;
    action: AuditAction;
    details?: Record<string, unknown>;
    ipAddress?: string;
    userAgent?: string;
  }): void {
    const entry: AuditEntry = {
      entryId: `audit-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
      fileId: params.fileId,
      jobId: params.jobId,
      userId: params.userId,
      action: params.action,
      timestamp: new Date(),
      details: params.details ?? {},
      ipAddress: params.ipAddress ?? null,
      userAgent: params.userAgent ?? null,
    };

    this.auditLog.push(entry);
    if (this.auditLog.length > this.maxAuditLogSize) {
      this.auditLog.shift();
    }

    this.info(`Audit: ${params.action}`, {
      fileId: params.fileId,
      userId: params.userId,
    });
  }

  /**
   * Get audit log
   */
  getAuditLog(options?: {
    fileId?: string;
    userId?: string;
    action?: AuditAction;
    limit?: number;
  }): readonly AuditEntry[] {
    let log = this.auditLog;

    if (options?.fileId) {
      log = log.filter(e => e.fileId === options.fileId);
    }
    if (options?.userId) {
      log = log.filter(e => e.userId === options.userId);
    }
    if (options?.action) {
      log = log.filter(e => e.action === options.action);
    }

    return log.slice(-(options?.limit ?? 100));
  }

  /**
   * Get audit statistics
   */
  getAuditStatistics(): {
    totalEntries: number;
    entriesByAction: Record<AuditAction, number>;
    entriesByUser: Record<string, number>;
  } {
    const entriesByAction: Record<AuditAction, number> = {
      FILE_CREATED: 0,
      FILE_DELETED: 0,
      FILE_MOVED: 0,
      FILE_COPIED: 0,
      FILE_RENAMED: 0,
      FILE_RETRIEVED: 0,
      FILE_DOWNLOADED: 0,
      FILE_ARCHIVED: 0,
      FILE_RESTORED: 0,
      FILE_COMPRESSED: 0,
      FILE_DECOMPRESSED: 0,
      FILE_ENCRYPTED: 0,
      FILE_DECRYPTED: 0,
      PERMISSION_CHANGED: 0,
      VERSION_CREATED: 0,
      VERSION_ROLLBACK: 0,
      CACHE_HIT: 0,
      CACHE_MISS: 0,
      CLEANUP_STARTED: 0,
      CLEANUP_COMPLETED: 0,
    };

    const entriesByUser: Record<string, number> = {};

    for (const entry of this.auditLog) {
      entriesByAction[entry.action]++;
      entriesByUser[entry.userId] = (entriesByUser[entry.userId] ?? 0) + 1;
    }

    return {
      totalEntries: this.auditLog.length,
      entriesByAction,
      entriesByUser,
    };
  }

  /**
   * Clear audit log
   */
  clearAuditLog(): void {
    this.auditLog = [];
  }

  /**
   * Export audit log
   */
  exportAuditLog(): readonly AuditEntry[] {
    return [...this.auditLog];
  }

  /**
   * Format audit entry
   */
  formatAuditEntry(entry: AuditEntry): string {
    return [
      `[${entry.timestamp.toISOString()}]`,
      entry.action,
      `File: ${entry.fileId}`,
      `User: ${entry.userId}`,
      entry.jobId ? `Job: ${entry.jobId}` : '',
    ]
      .filter(Boolean)
      .join(' ');
  }

  /**
   * Generate audit report
   */
  generateAuditReport(): string {
    const stats = this.getAuditStatistics();
    const lines = [
      '=== Audit Report ===',
      `Total Entries: ${stats.totalEntries}`,
      '',
      'Actions:',
    ];

    for (const [action, count] of Object.entries(stats.entriesByAction)) {
      if (count > 0) {
        lines.push(`  ${action}: ${count}`);
      }
    }

    lines.push('', 'Users:');

    for (const [user, count] of Object.entries(stats.entriesByUser)) {
      lines.push(`  ${user}: ${count}`);
    }

    return lines.join('\n');
  }
}
