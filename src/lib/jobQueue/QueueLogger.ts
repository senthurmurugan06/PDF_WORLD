/**
 * Queue Logger
 *
 * Logging service for queue operations.
 */

import type {
  QueueJob,
  QueueName,
  QueueAuditEntry,
} from './QueueTypes';

// ── Logger Level ────────────────────────────────────────────────

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

// ── Queue Logger ────────────────────────────────────────────────

export class QueueLogger {
  private auditLog: QueueAuditEntry[] = [];
  private maxLogSize: number;
  private minLevel: LogLevel;

  constructor(options?: { maxLogSize?: number; minLevel?: LogLevel }) {
    this.maxLogSize = options?.maxLogSize ?? 10000;
    this.minLevel = options?.minLevel ?? 'info';
  }

  /**
   * Log job queued
   */
  logJobQueued(job: QueueJob): void {
    this.log('info', `Job queued: ${job.jobId} in ${job.queueName} (Priority: ${job.priority})`);
    this.addAuditEntry({
      jobId: job.jobId,
      action: 'ENQUEUE',
      queueName: job.queueName,
      timestamp: new Date(),
      fromState: null,
      toState: 'queued',
      durationMs: 0,
      outcome: 'success',
    });
  }

  /**
   * Log job dequeued
   */
  logJobDequeued(job: QueueJob): void {
    this.log('info', `Job dequeued: ${job.jobId} from ${job.queueName}`);
    this.addAuditEntry({
      jobId: job.jobId,
      action: 'DEQUEUE',
      queueName: job.queueName,
      timestamp: new Date(),
      fromState: 'queued',
      toState: 'ready',
      durationMs: 0,
      outcome: 'success',
    });
  }

  /**
   * Log job dispatched
   */
  logJobDispatched(job: QueueJob, workerId: string): void {
    this.log('info', `Job dispatched: ${job.jobId} to worker ${workerId}`);
    this.addAuditEntry({
      jobId: job.jobId,
      action: 'DISPATCH',
      queueName: job.queueName,
      timestamp: new Date(),
      fromState: 'ready',
      toState: 'assigned',
      durationMs: 0,
      outcome: 'success',
      details: { workerId },
    });
  }

  /**
   * Log job completed
   */
  logJobCompleted(job: QueueJob, durationMs: number): void {
    this.log('info', `Job completed: ${job.jobId} in ${durationMs}ms`);
    this.addAuditEntry({
      jobId: job.jobId,
      action: 'COMPLETE',
      queueName: job.queueName,
      timestamp: new Date(),
      fromState: 'processing',
      toState: 'completed',
      durationMs,
      outcome: 'success',
    });
  }

  /**
   * Log job failed
   */
  logJobFailed(job: QueueJob, reason: string): void {
    this.log('error', `Job failed: ${job.jobId} - ${reason}`);
    this.addAuditEntry({
      jobId: job.jobId,
      action: 'FAIL',
      queueName: job.queueName,
      timestamp: new Date(),
      fromState: 'processing',
      toState: 'failed',
      durationMs: 0,
      outcome: 'failure',
      details: { reason },
    });
  }

  /**
   * Log job retried
   */
  logJobRetried(job: QueueJob, attempt: number): void {
    this.log('warn', `Job retried: ${job.jobId} (Attempt ${attempt})`);
    this.addAuditEntry({
      jobId: job.jobId,
      action: 'RETRY',
      queueName: job.queueName,
      timestamp: new Date(),
      fromState: 'failed',
      toState: 'retrying',
      durationMs: 0,
      outcome: 'success',
      details: { attempt },
    });
  }

  /**
   * Log job cancelled
   */
  logJobCancelled(job: QueueJob, reason?: string): void {
    this.log('info', `Job cancelled: ${job.jobId}${reason ? ` - ${reason}` : ''}`);
    this.addAuditEntry({
      jobId: job.jobId,
      action: 'CANCEL',
      queueName: job.queueName,
      timestamp: new Date(),
      fromState: job.status,
      toState: 'cancelled',
      durationMs: 0,
      outcome: 'success',
      details: { reason },
    });
  }

  /**
   * Log job moved to DLQ
   */
  logJobMovedToDLQ(job: QueueJob, reason: string): void {
    this.log('error', `Job moved to DLQ: ${job.jobId} - ${reason}`);
    this.addAuditEntry({
      jobId: job.jobId,
      action: 'DEAD_LETTER',
      queueName: 'dead_letter',
      timestamp: new Date(),
      fromState: job.status,
      toState: 'dead_letter',
      durationMs: 0,
      outcome: 'success',
      details: { reason, originalQueue: job.queueName },
    });
  }

  /**
   * Log queue paused
   */
  logQueuePaused(queueName: QueueName): void {
    this.log('info', `Queue paused: ${queueName}`);
  }

  /**
   * Log queue resumed
   */
  logQueueResumed(queueName: QueueName): void {
    this.log('info', `Queue resumed: ${queueName}`);
  }

  /**
   * Log queue drained
   */
  logQueueDrained(queueName: QueueName, jobsDrained: number): void {
    this.log('info', `Queue drained: ${queueName} (${jobsDrained} jobs)`);
  }

  /**
   * Log queue purged
   */
  logQueuePurged(queueName: QueueName, jobsPurged: number): void {
    this.log('warn', `Queue purged: ${queueName} (${jobsPurged} jobs)`);
  }

  /**
   * Log dispatch event
   */
  logDispatch(jobId: string, success: boolean, reason?: string): void {
    const level = success ? 'info' : 'warn';
    this.log(level, `Dispatch ${success ? 'succeeded' : 'failed'}: ${jobId}${reason ? ` - ${reason}` : ''}`);
  }

  /**
   * Log retry event
   */
  logRetry(jobId: string, attempt: number, success: boolean): void {
    const level = success ? 'info' : 'error';
    this.log(level, `Retry ${attempt} ${success ? 'succeeded' : 'failed'}: ${jobId}`);
  }

  /**
   * Log failure
   */
  logFailure(jobId: string, reason: string): void {
    this.log('error', `Failure: ${jobId} - ${reason}`);
  }

  /**
   * Log debug message
   */
  debug(message: string): void {
    this.log('debug', message);
  }

  /**
   * Log info message
   */
  info(message: string): void {
    this.log('info', message);
  }

  /**
   * Log warning message
   */
  warn(message: string): void {
    this.log('warn', message);
  }

  /**
   * Log error message
   */
  error(message: string): void {
    this.log('error', message);
  }

  /**
   * Get audit log
   */
  getAuditLog(filters?: {
    jobId?: string;
    queueName?: QueueName;
    action?: string;
    limit?: number;
  }): readonly QueueAuditEntry[] {
    let filtered = [...this.auditLog];

    if (filters?.jobId) {
      filtered = filtered.filter(e => e.jobId === filters.jobId);
    }
    if (filters?.queueName) {
      filtered = filtered.filter(e => e.queueName === filters.queueName);
    }
    if (filters?.action) {
      filtered = filtered.filter(e => e.action === filters.action);
    }

    if (filters?.limit) {
      filtered = filtered.slice(-filters.limit);
    }

    return filtered;
  }

  /**
   * Get audit log size
   */
  getAuditLogSize(): number {
    return this.auditLog.length;
  }

  /**
   * Clear audit log
   */
  clearAuditLog(): void {
    this.auditLog = [];
  }

  private log(level: LogLevel, message: string): void {
    if (!this.shouldLog(level)) return;

    const timestamp = new Date().toISOString();
    const prefix = `[${timestamp}] [${level.toUpperCase()}]`;

    switch (level) {
      case 'debug':
        console.debug(`${prefix} ${message}`);
        break;
      case 'info':
        console.info(`${prefix} ${message}`);
        break;
      case 'warn':
        console.warn(`${prefix} ${message}`);
        break;
      case 'error':
        console.error(`${prefix} ${message}`);
        break;
    }
  }

  private shouldLog(level: LogLevel): boolean {
    const levels: LogLevel[] = ['debug', 'info', 'warn', 'error'];
    const minIndex = levels.indexOf(this.minLevel);
    const currentIndex = levels.indexOf(level);
    return currentIndex >= minIndex;
  }

  private addAuditEntry(entry: QueueAuditEntry): void {
    this.auditLog.push(entry);

    // Keep only max log size
    if (this.auditLog.length > this.maxLogSize) {
      this.auditLog.shift();
    }
  }
}

// ── Logger Utilities ────────────────────────────────────────────

/**
 * Create logger with custom config
 */
export function createQueueLogger(options?: {
  maxLogSize?: number;
  minLevel?: LogLevel;
}): QueueLogger {
  return new QueueLogger(options);
}

/**
 * Format audit entry for display
 */
export function formatAuditEntry(entry: QueueAuditEntry): string {
  const timestamp = entry.timestamp.toISOString();
  const duration = entry.durationMs > 0 ? ` (${entry.durationMs}ms)` : '';
  const stateChange = entry.fromState ? `${entry.fromState} → ${entry.toState}` : entry.toState;

  return `${timestamp} [${entry.queueName}] ${entry.action} (${entry.jobId}) ${stateChange}${duration} - ${entry.outcome}`;
}

/**
 * Generate audit report
 */
export function generateAuditReport(entries: readonly QueueAuditEntry[]): string {
  const lines: string[] = ['Queue Audit Report', '=' .repeat(50), ''];

  for (const entry of entries) {
    lines.push(formatAuditEntry(entry));

    if (entry.details) {
      lines.push(`  Details: ${JSON.stringify(entry.details, null, 2)}`);
    }

    lines.push('');
  }

  return lines.join('\n');
}
