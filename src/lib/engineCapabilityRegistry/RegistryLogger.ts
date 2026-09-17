/**
 * Registry Logger
 *
 * Logging service for registry operations and events.
 */

import type {
  EngineRegistration,
  RegistryEvent,
} from './RegistryTypes';

// ── Log Entry Types ─────────────────────────────────────────────

export type LogLevel = 'info' | 'warn' | 'error' | 'debug';

export interface RegistryLogEntry {
  readonly timestamp: Date;
  readonly level: LogLevel;
  readonly message: string;
  readonly engineId?: string;
  readonly data?: Record<string, unknown>;
}

// ── Registry Logger ─────────────────────────────────────────────

export class RegistryLogger {
  private logs: RegistryLogEntry[] = [];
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
   * Log engine registration
   */
  logRegistration(registration: EngineRegistration): void {
    this.info(
      `Engine registered: ${registration.metadata.engineName} (${registration.metadata.engineId})`,
      registration.metadata.engineId,
      {
        version: registration.metadata.engineVersion,
        vendor: registration.metadata.vendor,
        type: registration.metadata.engineType,
      },
    );
  }

  /**
   * Log engine update
   */
  logUpdate(engineId: string, changes: Partial<EngineRegistration>): void {
    this.info(
      `Engine updated: ${engineId}`,
      engineId,
      { changes: Object.keys(changes) },
    );
  }

  /**
   * Log engine unregistration
   */
  logUnregistration(engineId: string): void {
    this.info(`Engine unregistered: ${engineId}`, engineId);
  }

  /**
   * Log health change
   */
  logHealthChange(engineId: string, oldStatus: string, newStatus: string): void {
    this.info(
      `Health changed: ${engineId} from ${oldStatus} to ${newStatus}`,
      engineId,
      { oldStatus, newStatus },
    );
  }

  /**
   * Log capability change
   */
  logCapabilityChange(engineId: string): void {
    this.info(`Capabilities changed: ${engineId}`, engineId);
  }

  /**
   * Log registry event
   */
  logEvent(event: RegistryEvent): void {
    this.info(
      `Registry event: ${event.type}`,
      event.engineId,
      event.data,
    );
  }

  /**
   * Get all logs
   */
  getLogs(): readonly RegistryLogEntry[] {
    return this.logs;
  }

  /**
   * Get logs for a specific engine
   */
  getLogsForEngine(engineId: string): readonly RegistryLogEntry[] {
    return this.logs.filter((log) => log.engineId === engineId);
  }

  /**
   * Get logs by level
   */
  getLogsByLevel(level: LogLevel): readonly RegistryLogEntry[] {
    return this.logs.filter((log) => log.level === level);
  }

  /**
   * Get recent logs
   */
  getRecentLogs(count: number): readonly RegistryLogEntry[] {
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
    level: LogLevel,
    message: string,
    engineId?: string,
    data?: Record<string, unknown>,
  ): void {
    const entry: RegistryLogEntry = {
      timestamp: new Date(),
      level,
      message,
      engineId,
      data,
    };

    // Add to logs
    this.logs.push(entry);

    // Trim logs if over limit
    if (this.logs.length > this.maxLogs) {
      this.logs = this.logs.slice(-this.maxLogs);
    }

    // Console output if enabled
    if (this.enabled) {
      this.consoleLog(entry);
    }
  }

  private consoleLog(entry: RegistryLogEntry): void {
    const prefix = `[RegistryLogger] ${entry.timestamp.toISOString()}`;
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

// ── Default Logger Instance ─────────────────────────────────────

let defaultLogger: RegistryLogger | null = null;

export function getDefaultLogger(): RegistryLogger {
  if (!defaultLogger) {
    defaultLogger = new RegistryLogger();
  }
  return defaultLogger;
}

export function resetDefaultLogger(): void {
  defaultLogger = null;
}
