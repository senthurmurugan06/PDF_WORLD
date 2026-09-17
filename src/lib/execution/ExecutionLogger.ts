/**
 * Execution Logger
 *
 * Logs execution operations, worker assignments, and audit events.
 */

// ── Log Levels ──────────────────────────────────────────────────

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

// ── Execution Logger ────────────────────────────────────────────

export class ExecutionLogger {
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
   * Log execution start
   */
  logExecutionStart(executionId: string, jobId: string, operation: string): void {
    this.info('Execution started', { executionId, jobId, operation });
  }

  /**
   * Log execution end
   */
  logExecutionEnd(executionId: string, jobId: string, success: boolean, durationMs: number): void {
    const level: LogLevel = success ? 'info' : 'error';
    this[level]('Execution ended', { executionId, jobId, success, durationMs });
  }

  /**
   * Log worker assignment
   */
  logWorkerAssignment(executionId: string, workerId: string, engineId: string | null): void {
    this.info('Worker assigned', { executionId, workerId, engineId });
  }

  /**
   * Log resource allocation
   */
  logResourceAllocation(executionId: string, memoryBytes: number, cpuReserved: boolean): void {
    this.debug('Resources allocated', { executionId, memoryBytes, cpuReserved });
  }

  /**
   * Log progress update
   */
  logProgressUpdate(executionId: string, overall: number, stageName: string): void {
    this.debug('Progress updated', { executionId, overall, stageName });
  }

  /**
   * Log retry
   */
  logRetry(executionId: string, retryCount: number, strategy: string, reason: string): void {
    this.warn('Execution retried', { executionId, retryCount, strategy, reason });
  }

  /**
   * Log cancellation
   */
  logCancellation(executionId: string, reason: string, cancelledBy: string): void {
    this.warn('Execution cancelled', { executionId, reason, cancelledBy });
  }

  /**
   * Log timeout
   */
  logTimeout(executionId: string, timeoutType: string, timeoutMs: number): void {
    this.error('Execution timed out', { executionId, timeoutType, timeoutMs });
  }

  /**
   * Record audit entry
   */
  recordAudit(params: {
    executionId: string;
    jobId: string;
    action: AuditAction;
    userId: string;
    details?: Record<string, unknown>;
  }): void {
    const entry: AuditEntry = {
      entryId: `audit-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
      executionId: params.executionId,
      jobId: params.jobId,
      action: params.action,
      userId: params.userId,
      timestamp: new Date(),
      details: params.details ?? {},
    };

    this.auditLog.push(entry);
    if (this.auditLog.length > this.maxAuditLogSize) {
      this.auditLog.shift();
    }

    this.info(`Audit: ${params.action}`, {
      executionId: params.executionId,
      userId: params.userId,
    });
  }

  /**
   * Get audit log
   */
  getAuditLog(options?: {
    executionId?: string;
    userId?: string;
    action?: AuditAction;
    limit?: number;
  }): readonly AuditEntry[] {
    let log = this.auditLog;

    if (options?.executionId) {
      log = log.filter(e => e.executionId === options.executionId);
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
  } {
    const entriesByAction: Record<AuditAction, number> = {
      EXECUTION_STARTED: 0,
      EXECUTION_COMPLETED: 0,
      EXECUTION_FAILED: 0,
      EXECUTION_CANCELLED: 0,
      EXECUTION_RETRIED: 0,
      WORKER_ALLOCATED: 0,
      WORKER_RELEASED: 0,
      VALIDATION_STARTED: 0,
      VALIDATION_COMPLETED: 0,
    };

    for (const entry of this.auditLog) {
      entriesByAction[entry.action]++;
    }

    return {
      totalEntries: this.auditLog.length,
      entriesByAction,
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
      `Execution: ${entry.executionId}`,
      `User: ${entry.userId}`,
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
      '=== Execution Audit Report ===',
      `Total Entries: ${stats.totalEntries}`,
      '',
      'Actions:',
    ];

    for (const [action, count] of Object.entries(stats.entriesByAction)) {
      if (count > 0) {
        lines.push(`  ${action}: ${count}`);
      }
    }

    return lines.join('\n');
  }
}

// ── Audit Types ─────────────────────────────────────────────────

export type AuditAction =
  | 'EXECUTION_STARTED'
  | 'EXECUTION_COMPLETED'
  | 'EXECUTION_FAILED'
  | 'EXECUTION_CANCELLED'
  | 'EXECUTION_RETRIED'
  | 'WORKER_ALLOCATED'
  | 'WORKER_RELEASED'
  | 'VALIDATION_STARTED'
  | 'VALIDATION_COMPLETED';

export interface AuditEntry {
  readonly entryId: string;
  readonly executionId: string;
  readonly jobId: string;
  readonly action: AuditAction;
  readonly userId: string;
  readonly timestamp: Date;
  readonly details: Record<string, unknown>;
}
