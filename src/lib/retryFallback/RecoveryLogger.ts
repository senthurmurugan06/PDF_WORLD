/**
 * Recovery Logger
 *
 * Logging and audit trail for recovery operations.
 */

import type {
  RecoveryPlan,
  RecoveryResult,
  RecoveryStrategy,
  FailureCategory,
} from './RecoveryTypes';

// ── Recovery Log Levels ─────────────────────────────────────────

export const LogLevel = {
  DEBUG: 'debug',
  INFO: 'info',
  WARN: 'warn',
  ERROR: 'error',
  AUDIT: 'audit',
} as const;

export type LogLevel = typeof LogLevel[keyof typeof LogLevel];

export interface RecoveryLogEntry {
  readonly timestamp: Date;
  readonly level: LogLevel;
  readonly message: string;
  readonly recoveryId?: string;
  readonly jobId?: string;
  readonly details: Record<string, unknown>;
}

// ── Recovery Logger ─────────────────────────────────────────────

export class RecoveryLogger {
  private logs: RecoveryLogEntry[] = [];
  private maxLogs: number;

  constructor(config?: { maxLogs?: number }) {
    this.maxLogs = config?.maxLogs ?? 10000;
  }

  /**
   * Log failure analysis
   */
  logFailureAnalysis(recoveryId: string, jobId: string, category: FailureCategory, message: string): void {
    this.log(LogLevel.INFO, `Failure analyzed: ${category} - ${message}`, recoveryId, jobId);
  }

  /**
   * Log recovery plan created
   */
  logRecoveryPlanCreated(plan: RecoveryPlan): void {
    this.log(LogLevel.INFO, `Recovery plan created: ${plan.strategy}`, plan.recoveryId, plan.jobId, {
      strategy: plan.strategy,
      selectedEngine: plan.selectedEngine,
      selectedWorker: plan.selectedWorker,
      expectedQuality: plan.expectedQuality,
      expectedSimilarity: plan.expectedSimilarity,
    });
  }

  /**
   * Log retry started
   */
  logRetryStarted(recoveryId: string, jobId: string, strategy: RecoveryStrategy, retryCount: number): void {
    this.log(LogLevel.INFO, `Retry started: ${strategy} (attempt ${retryCount + 1})`, recoveryId, jobId, {
      strategy,
      retryCount,
    });
  }

  /**
   * Log retry completed
   */
  logRetryCompleted(recoveryId: string, jobId: string, success: boolean, duration: number): void {
    this.log(
      success ? LogLevel.INFO : LogLevel.WARN,
      `Retry ${success ? 'completed' : 'failed'} in ${duration}ms`,
      recoveryId,
      jobId,
      { success, duration },
    );
  }

  /**
   * Log fallback started
   */
  logFallbackStarted(recoveryId: string, jobId: string, strategy: RecoveryStrategy, fromEngine: string, toEngine: string): void {
    this.log(LogLevel.INFO, `Fallback started: ${fromEngine} → ${toEngine}`, recoveryId, jobId, {
      strategy,
      fromEngine,
      toEngine,
    });
  }

  /**
   * Log fallback completed
   */
  logFallbackCompleted(recoveryId: string, jobId: string, success: boolean, duration: number): void {
    this.log(
      success ? LogLevel.INFO : LogLevel.WARN,
      `Fallback ${success ? 'completed' : 'failed'} in ${duration}ms`,
      recoveryId,
      jobId,
      { success, duration },
    );
  }

  /**
   * Log recovery succeeded
   */
  logRecoverySucceeded(result: RecoveryResult): void {
    this.log(LogLevel.INFO, `Recovery succeeded: ${result.strategy}`, result.recoveryId, result.jobId, {
      strategy: result.strategy,
      retryCount: result.retryCount,
      fallbackCount: result.fallbackCount,
      finalEngine: result.finalEngine,
      duration: result.duration,
    });
  }

  /**
   * Log recovery failed
   */
  logRecoveryFailed(result: RecoveryResult, reason: string): void {
    this.log(LogLevel.ERROR, `Recovery failed: ${reason}`, result.recoveryId, result.jobId, {
      strategy: result.strategy,
      retryCount: result.retryCount,
      fallbackCount: result.fallbackCount,
      reason,
    });
  }

  /**
   * Log manual review required
   */
  logManualReviewRequired(recoveryId: string, jobId: string, reason: string): void {
    this.log(LogLevel.WARN, `Manual review required: ${reason}`, recoveryId, jobId, { reason });
  }

  /**
   * Log audit trail
   */
  logAuditTrail(result: RecoveryResult): void {
    this.log(LogLevel.AUDIT, 'Recovery audit trail', result.recoveryId, result.jobId, {
      status: result.status,
      strategy: result.strategy,
      success: result.success,
      retryCount: result.retryCount,
      fallbackCount: result.fallbackCount,
      previousEngines: result.previousEngines,
      finalEngine: result.finalEngine,
      duration: result.duration,
    });
  }

  /**
   * Log generic message
   */
  private log(
    level: LogLevel,
    message: string,
    recoveryId?: string,
    jobId?: string,
    details?: Record<string, unknown>,
  ): void {
    const entry: RecoveryLogEntry = {
      timestamp: new Date(),
      level,
      message,
      recoveryId,
      jobId,
      details: details ?? {},
    };

    this.logs.push(entry);

    // Keep only last N logs
    if (this.logs.length > this.maxLogs) {
      this.logs.shift();
    }

    // Console output in development
    if (level === LogLevel.ERROR || level === LogLevel.AUDIT) {
      console.log(`[RecoveryLogger] ${level.toUpperCase()}: ${message}`);
    }
  }

  /**
   * Get logs
   */
  getLogs(level?: LogLevel, limit: number = 100): readonly RecoveryLogEntry[] {
    let filteredLogs = this.logs;
    if (level) {
      filteredLogs = filteredLogs.filter(log => log.level === level);
    }
    return filteredLogs.slice(-limit);
  }

  /**
   * Get logs by recovery ID
   */
  getLogsByRecoveryId(recoveryId: string): readonly RecoveryLogEntry[] {
    return this.logs.filter(log => log.recoveryId === recoveryId);
  }

  /**
   * Get logs by job ID
   */
  getLogsByJobId(jobId: string): readonly RecoveryLogEntry[] {
    return this.logs.filter(log => log.jobId === jobId);
  }

  /**
   * Clear logs
   */
  clearLogs(): void {
    this.logs = [];
  }

  /**
   * Get log count
   */
  getLogCount(): number {
    return this.logs.length;
  }
}
