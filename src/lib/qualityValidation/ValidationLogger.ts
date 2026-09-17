/**
 * Validation Logger
 *
 * Logging and audit trail for validation operations.
 */

import type { ValidationResult, ValidationType } from './ValidationTypes';

// ── Validation Log Levels ───────────────────────────────────────

export const LogLevel = {
  DEBUG: 'debug',
  INFO: 'info',
  WARN: 'warn',
  ERROR: 'error',
  AUDIT: 'audit',
} as const;

export type LogLevel = typeof LogLevel[keyof typeof LogLevel];

export interface ValidationLogEntry {
  readonly timestamp: Date;
  readonly level: LogLevel;
  readonly message: string;
  readonly validationId?: string;
  readonly fileId?: string;
  readonly jobId?: string;
  readonly details: Record<string, unknown>;
}

// ── Validation Logger ───────────────────────────────────────────

export class ValidationLogger {
  private logs: ValidationLogEntry[] = [];
  private maxLogs: number;

  constructor(config?: { maxLogs?: number }) {
    this.maxLogs = config?.maxLogs ?? 10000;
  }

  /**
   * Log validation started
   */
  logValidationStarted(validationId: string, fileId: string, jobId?: string): void {
    this.log(LogLevel.INFO, 'Validation started', validationId, fileId, jobId);
  }

  /**
   * Log validation completed
   */
  logValidationCompleted(result: ValidationResult): void {
    this.log(LogLevel.INFO, 'Validation completed', result.validationId, result.fileId, result.jobId ?? undefined, {
      status: result.status,
      overallScore: result.overallScore,
      qualityGrade: result.qualityGrade,
      validatorCount: result.validatorResults.length,
      duration: result.validationDuration,
    });
  }

  /**
   * Log validation failed
   */
  logValidationFailed(validationId: string, fileId: string, error: string, jobId?: string): void {
    this.log(LogLevel.ERROR, `Validation failed: ${error}`, validationId, fileId, jobId);
  }

  /**
   * Log validator execution
   */
  logValidatorExecution(
    type: ValidationType,
    validationId: string,
    fileId: string,
    passed: boolean,
    score: number,
    duration: number,
    jobId?: string,
  ): void {
    this.log(
      passed ? LogLevel.INFO : LogLevel.WARN,
      `Validator ${type} ${passed ? 'passed' : 'failed'} with score ${score}%`,
      validationId,
      fileId,
      jobId,
      { validatorType: type, passed, score, duration },
    );
  }

  /**
   * Log audit trail
   */
  logAuditTrail(result: ValidationResult): void {
    this.log(LogLevel.AUDIT, 'Validation audit trail', result.validationId, result.fileId, result.jobId ?? undefined, {
      status: result.status,
      overallScore: result.overallScore,
      qualityGrade: result.qualityGrade,
      validatorResults: result.validatorResults.map(vr => ({
        type: vr.validatorType,
        status: vr.status,
        score: vr.score,
        passed: vr.passed,
      })),
      errors: result.errors.length,
      warnings: result.warnings.length,
    });
  }

  /**
   * Log generic message
   */
  private log(
    level: LogLevel,
    message: string,
    validationId?: string,
    fileId?: string,
    jobId?: string,
    details?: Record<string, unknown>,
  ): void {
    const entry: ValidationLogEntry = {
      timestamp: new Date(),
      level,
      message,
      validationId,
      fileId,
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
      console.log(`[ValidationLogger] ${level.toUpperCase()}: ${message}`);
    }
  }

  /**
   * Get logs
   */
  getLogs(level?: LogLevel, limit: number = 100): readonly ValidationLogEntry[] {
    let filteredLogs = this.logs;
    if (level) {
      filteredLogs = filteredLogs.filter(log => log.level === level);
    }
    return filteredLogs.slice(-limit);
  }

  /**
   * Get logs by validation ID
   */
  getLogsByValidationId(validationId: string): readonly ValidationLogEntry[] {
    return this.logs.filter(log => log.validationId === validationId);
  }

  /**
   * Get logs by file ID
   */
  getLogsByFileId(fileId: string): readonly ValidationLogEntry[] {
    return this.logs.filter(log => log.fileId === fileId);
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
