/**
 * Selection Logger
 *
 * Logs selection decisions and events.
 */

import type {
  SelectionLogEntry,
  SelectionLogLevel,
  SelectionResult,
  SelectionEvent,
  SelectionWarning,
} from './SelectionTypes';

// ── Selection Logger ────────────────────────────────────────────

export class SelectionLogger {
  private logs: SelectionLogEntry[] = [];
  private enabled: boolean;
  private maxLogs: number;

  constructor(enabled = false, maxLogs = 1000) {
    this.enabled = enabled;
    this.maxLogs = maxLogs;
  }

  /**
   * Log an info message
   */
  info(message: string, engineId?: string, data?: Record<string, unknown>): void {
    this.log('info', message, engineId, data);
  }

  /**
   * Log a warning message
   */
  warn(message: string, engineId?: string, data?: Record<string, unknown>): void {
    this.log('warn', message, engineId, data);
  }

  /**
   * Log an error message
   */
  error(message: string, engineId?: string, data?: Record<string, unknown>): void {
    this.log('error', message, engineId, data);
  }

  /**
   * Log a debug message
   */
  debug(message: string, engineId?: string, data?: Record<string, unknown>): void {
    this.log('debug', message, engineId, data);
  }

  /**
   * Log selection result
   */
  logSelectionResult(result: SelectionResult): void {
    this.info(
      `Engine selected: ${result.selectedEngine.metadata.engineName} (score: ${(result.selectionScore * 100).toFixed(1)}%)`,
      result.selectedEngine.metadata.engineId,
      {
        selectionScore: result.selectionScore,
        selectionReason: result.selectionReason,
        estimatedConversionTime: result.estimatedConversionTime,
        warnings: result.warnings.length,
        alternatives: result.alternativeEngines.length,
      },
    );
  }

  /**
   * Log rejected engine
   */
  logRejectedEngine(engineId: string, reason: string): void {
    this.info(`Engine rejected: ${engineId}`, engineId, { reason });
  }

  /**
   * Log fallback decision
   */
  logFallback(fromEngineId: string, toEngineId: string, reason: string): void {
    this.warn(
      `Fallback from ${fromEngineId} to ${toEngineId}`,
      toEngineId,
      { fromEngine: fromEngineId, reason },
    );
  }

  /**
   * Log selection event
   */
  logEvent(event: SelectionEvent): void {
    this.info(
      `Selection event: ${event.type}`,
      event.engineId,
      event.data,
    );
  }

  /**
   * Log scoring details
   */
  logScoring(
    engineId: string,
    score: number,
    factors: readonly { name: string; score: number; weight: number }[],
  ): void {
    this.debug(
      `Scoring ${engineId}: ${(score * 100).toFixed(1)}%`,
      engineId,
      { score, factors: factors.map((f) => `${f.name}: ${(f.score * 100).toFixed(0)}%`) },
    );
  }

  /**
   * Log warnings
   */
  logWarnings(warnings: readonly SelectionWarning[]): void {
    for (const warning of warnings) {
      if (warning.severity === 'error') {
        this.error(warning.message, warning.engineId, { code: warning.code });
      } else {
        this.warn(warning.message, warning.engineId, { code: warning.code });
      }
    }
  }

  /**
   * Get all logs
   */
  getLogs(): readonly SelectionLogEntry[] {
    return this.logs;
  }

  /**
   * Get logs for specific engine
   */
  getLogsForEngine(engineId: string): readonly SelectionLogEntry[] {
    return this.logs.filter((log) => log.engineId === engineId);
  }

  /**
   * Get logs by level
   */
  getLogsByLevel(level: SelectionLogLevel): readonly SelectionLogEntry[] {
    return this.logs.filter((log) => log.level === level);
  }

  /**
   * Get recent logs
   */
  getRecentLogs(count: number): readonly SelectionLogEntry[] {
    return this.logs.slice(-count);
  }

  /**
   * Clear all logs
   */
  clear(): void {
    this.logs = [];
  }

  /**
   * Enable or disable logging
   */
  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  /**
   * Get log count
   */
  getLogCount(): number {
    return this.logs.length;
  }

  // ── Private Methods ─────────────────────────────────────────────

  private log(
    level: SelectionLogLevel,
    message: string,
    engineId?: string,
    data?: Record<string, unknown>,
  ): void {
    const entry: SelectionLogEntry = {
      timestamp: new Date(),
      level,
      message,
      engineId,
      data,
    };

    this.logs.push(entry);

    if (this.logs.length > this.maxLogs) {
      this.logs = this.logs.slice(-this.maxLogs);
    }

    if (this.enabled) {
      this.consoleLog(entry);
    }
  }

  private consoleLog(entry: SelectionLogEntry): void {
    const prefix = `[SelectionLogger] ${entry.timestamp.toISOString()}`;
    const enginePart = entry.engineId ? ` [${entry.engineId}]` : '';

    switch (entry.level) {
      case 'info':
        console.log(`${prefix}${enginePart} INFO: ${entry.message}`);
        break;
      case 'warn':
        console.warn(`${prefix}${enginePart} WARN: ${entry.message}`);
        break;
      case 'error':
        console.error(`${prefix}${enginePart} ERROR: ${entry.message}`);
        break;
      case 'debug':
        console.debug(`${prefix}${enginePart} DEBUG: ${entry.message}`);
        break;
    }
  }
}

// ── Singleton Instance ──────────────────────────────────────────

let defaultLogger: SelectionLogger | null = null;

export function getDefaultSelectionLogger(): SelectionLogger {
  if (!defaultLogger) {
    defaultLogger = new SelectionLogger();
  }
  return defaultLogger;
}

export function resetDefaultSelectionLogger(): void {
  defaultLogger = null;
}
