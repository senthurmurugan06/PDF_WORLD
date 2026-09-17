/**
 * Similarity Logger
 *
 * Logging and audit trail for comparison operations.
 */

import type { ComparisonResult, Difference } from './SimilarityTypes';

// ── Similarity Log Levels ───────────────────────────────────────

export const LogLevel = {
  DEBUG: 'debug',
  INFO: 'info',
  WARN: 'warn',
  ERROR: 'error',
  AUDIT: 'audit',
} as const;

export type LogLevel = typeof LogLevel[keyof typeof LogLevel];

export interface SimilarityLogEntry {
  readonly timestamp: Date;
  readonly level: LogLevel;
  readonly message: string;
  readonly comparisonId?: string;
  readonly details: Record<string, unknown>;
}

// ── Similarity Logger ───────────────────────────────────────────

export class SimilarityLogger {
  private logs: SimilarityLogEntry[] = [];
  private maxLogs: number;

  constructor(config?: { maxLogs?: number }) {
    this.maxLogs = config?.maxLogs ?? 10000;
  }

  /**
   * Log comparison started
   */
  logComparisonStarted(comparisonId: string, originalFileId: string, convertedFileId: string): void {
    this.log(LogLevel.INFO, 'Comparison started', comparisonId, {
      originalFileId,
      convertedFileId,
    });
  }

  /**
   * Log comparison completed
   */
  logComparisonCompleted(result: ComparisonResult): void {
    this.log(LogLevel.INFO, 'Comparison completed', result.comparisonId, {
      status: result.status,
      overallSimilarity: result.overallSimilarity,
      qualityGrade: result.qualityGrade,
      comparatorCount: result.comparatorResults.length,
      duration: result.comparisonDuration,
    });
  }

  /**
   * Log comparison failed
   */
  logComparisonFailed(comparisonId: string, error: string): void {
    this.log(LogLevel.ERROR, `Comparison failed: ${error}`, comparisonId);
  }

  /**
   * Log comparator execution
   */
  logComparatorExecution(
    type: string,
    comparisonId: string,
    similarity: number,
    duration: number,
  ): void {
    this.log(
      similarity >= 70 ? LogLevel.INFO : LogLevel.WARN,
      `Comparator ${type} completed with similarity ${similarity.toFixed(1)}%`,
      comparisonId,
      { comparatorType: type, similarity, duration },
    );
  }

  /**
   * Log detected differences
   */
  logDetectedDifferences(comparisonId: string, differences: ReadonlyArray<Difference>): void {
    this.log(LogLevel.INFO, `Detected ${differences.length} difference(s)`, comparisonId, {
      critical: differences.filter(d => d.severity === 'critical').length,
      error: differences.filter(d => d.severity === 'error').length,
      warning: differences.filter(d => d.severity === 'warning').length,
      info: differences.filter(d => d.severity === 'info').length,
    });
  }

  /**
   * Log recommendations
   */
  logRecommendations(comparisonId: string, recommendations: ReadonlyArray<string>): void {
    if (recommendations.length > 0) {
      this.log(LogLevel.INFO, `Generated ${recommendations.length} recommendation(s)`, comparisonId, {
        recommendations,
      });
    }
  }

  /**
   * Log audit trail
   */
  logAuditTrail(result: ComparisonResult): void {
    this.log(LogLevel.AUDIT, 'Comparison audit trail', result.comparisonId, {
      status: result.status,
      overallSimilarity: result.overallSimilarity,
      qualityGrade: result.qualityGrade,
      comparatorResults: result.comparatorResults.map(cr => ({
        type: cr.comparatorType,
        similarity: cr.similarity,
        passed: cr.passed,
      })),
      differences: result.differences.length,
      recommendations: result.recommendations.length,
    });
  }

  /**
   * Log generic message
   */
  private log(
    level: LogLevel,
    message: string,
    comparisonId?: string,
    details?: Record<string, unknown>,
  ): void {
    const entry: SimilarityLogEntry = {
      timestamp: new Date(),
      level,
      message,
      comparisonId,
      details: details ?? {},
    };

    this.logs.push(entry);

    // Keep only last N logs
    if (this.logs.length > this.maxLogs) {
      this.logs.shift();
    }

    // Console output in development
    if (level === LogLevel.ERROR || level === LogLevel.AUDIT) {
      console.log(`[SimilarityLogger] ${level.toUpperCase()}: ${message}`);
    }
  }

  /**
   * Get logs
   */
  getLogs(level?: LogLevel, limit: number = 100): readonly SimilarityLogEntry[] {
    let filteredLogs = this.logs;
    if (level) {
      filteredLogs = filteredLogs.filter(log => log.level === level);
    }
    return filteredLogs.slice(-limit);
  }

  /**
   * Get logs by comparison ID
   */
  getLogsByComparisonId(comparisonId: string): readonly SimilarityLogEntry[] {
    return this.logs.filter(log => log.comparisonId === comparisonId);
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
