/**
 * Worker Logger
 *
 * Logging service for worker pool operations.
 */

import type {
  WorkerInfo,
  WorkerAuditEntry,
  WorkerPoolStatistics,
} from './WorkerTypes';

// ── Logger Level ────────────────────────────────────────────────

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

// ── Worker Logger ───────────────────────────────────────────────

export class WorkerLogger {
  private auditLog: WorkerAuditEntry[] = [];
  private maxLogSize: number;
  private minLevel: LogLevel;

  constructor(options?: { maxLogSize?: number; minLevel?: LogLevel }) {
    this.maxLogSize = options?.maxLogSize ?? 10000;
    this.minLevel = options?.minLevel ?? 'info';
  }

  /**
   * Log worker registration
   */
  logRegistration(worker: WorkerInfo): void {
    this.log('info', `Worker registered: ${worker.workerId} (${worker.workerType})`);
    this.addAuditEntry({
      workerId: worker.workerId,
      action: 'REGISTER',
      timestamp: new Date(),
      durationMs: 0,
      jobId: null,
      outcome: 'success',
      details: {
        workerType: worker.workerType,
        engine: worker.engine,
        maxConcurrentJobs: worker.maxConcurrentJobs,
      },
    });
  }

  /**
   * Log worker removal
   */
  logRemoval(workerId: string, reason?: string): void {
    this.log('info', `Worker removed: ${workerId}${reason ? ` (${reason})` : ''}`);
    this.addAuditEntry({
      workerId,
      action: 'REMOVE',
      timestamp: new Date(),
      durationMs: 0,
      jobId: null,
      outcome: 'success',
      details: { reason },
    });
  }

  /**
   * Log worker assignment
   */
  logAssignment(workerId: string, jobId: string, durationMs: number = 0): void {
    this.log('info', `Worker assigned: ${workerId} → Job ${jobId}`);
    this.addAuditEntry({
      workerId,
      action: 'ASSIGN',
      timestamp: new Date(),
      durationMs,
      jobId,
      outcome: 'success',
    });
  }

  /**
   * Log worker release
   */
  logRelease(workerId: string, jobId: string, success: boolean): void {
    this.log('info', `Worker released: ${workerId} ← Job ${jobId} (${success ? 'SUCCESS' : 'FAILED'})`);
    this.addAuditEntry({
      workerId,
      action: 'RELEASE',
      timestamp: new Date(),
      durationMs: 0,
      jobId,
      outcome: success ? 'success' : 'failure',
    });
  }

  /**
   * Log heartbeat received
   */
  logHeartbeat(workerId: string): void {
    this.log('debug', `Heartbeat received: ${workerId}`);
  }

  /**
   * Log health change
   */
  logHealthChange(workerId: string, oldScore: number, newScore: number): void {
    const level = newScore < oldScore ? 'warn' : 'info';
    this.log(level, `Health changed: ${workerId} ${oldScore} → ${newScore}`);
  }

  /**
   * Log worker failure
   */
  logFailure(workerId: string, reason: string): void {
    this.log('error', `Worker failed: ${workerId} - ${reason}`);
    this.addAuditEntry({
      workerId,
      action: 'FAIL',
      timestamp: new Date(),
      durationMs: 0,
      jobId: null,
      outcome: 'failure',
      details: { reason },
    });
  }

  /**
   * Log worker recovery
   */
  logRecovery(workerId: string, success: boolean): void {
    const level = success ? 'info' : 'error';
    this.log(level, `Worker recovery: ${workerId} (${success ? 'SUCCESS' : 'FAILED'})`);
    this.addAuditEntry({
      workerId,
      action: 'RECOVER',
      timestamp: new Date(),
      durationMs: 0,
      jobId: null,
      outcome: success ? 'success' : 'failure',
    });
  }

  /**
   * Log scaling action
   */
  logScaling(action: string, currentWorkers: number, targetWorkers: number): void {
    this.log('info', `Scaling: ${action} ${currentWorkers} → ${targetWorkers}`);
  }

  /**
   * Log pool statistics
   */
  logStatistics(stats: WorkerPoolStatistics): void {
    this.log('info', [
      `Pool Statistics:`,
      `  Total Workers: ${stats.totalWorkers}`,
      `  Active: ${stats.activeWorkers}`,
      `  Idle: ${stats.idleWorkers}`,
      `  Busy: ${stats.busyWorkers}`,
      `  Unhealthy: ${stats.unhealthyWorkers}`,
      `  Overall Load: ${stats.overallLoad.toFixed(1)}%`,
      `  Overall Health: ${stats.overallHealth.toFixed(1)}%`,
    ].join('\n'));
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
  getAuditLog(workerId?: string): readonly WorkerAuditEntry[] {
    if (workerId) {
      return this.auditLog.filter(entry => entry.workerId === workerId);
    }
    return this.auditLog;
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

  private addAuditEntry(entry: WorkerAuditEntry): void {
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
export function createWorkerLogger(options?: {
  maxLogSize?: number;
  minLevel?: LogLevel;
}): WorkerLogger {
  return new WorkerLogger(options);
}

/**
 * Format audit entry for display
 */
export function formatAuditEntry(entry: WorkerAuditEntry): string {
  const timestamp = entry.timestamp.toISOString();
  const duration = entry.durationMs > 0 ? ` (${entry.durationMs}ms)` : '';
  const job = entry.jobId ? ` [Job: ${entry.jobId}]` : '';

  return `${timestamp} [${entry.workerId}] ${entry.action}${job}${duration} - ${entry.outcome}`;
}

/**
 * Generate audit report
 */
export function generateAuditReport(entries: readonly WorkerAuditEntry[]): string {
  const lines: string[] = ['Worker Audit Report', '=' .repeat(50), ''];

  for (const entry of entries) {
    lines.push(formatAuditEntry(entry));

    if (entry.details) {
      lines.push(`  Details: ${JSON.stringify(entry.details, null, 2)}`);
    }

    lines.push('');
  }

  return lines.join('\n');
}
