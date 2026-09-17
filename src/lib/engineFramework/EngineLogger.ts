export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

interface LogEntry {
  level: LogLevel;
  message: string;
  engineId?: string;
  timestamp: Date;
  data?: Record<string, unknown>;
}

export class EngineLogger {
  private logs: LogEntry[] = [];
  private maxLogs = 10000;
  private minLevel: LogLevel = 'info';

  private levelPriority: Record<LogLevel, number> = {
    debug: 0,
    info: 1,
    warn: 2,
    error: 3,
  };

  setMinLevel(level: LogLevel): void {
    this.minLevel = level;
  }

  debug(message: string, engineId?: string, data?: Record<string, unknown>): void {
    this.log('debug', message, engineId, data);
  }

  info(message: string, engineId?: string, data?: Record<string, unknown>): void {
    this.log('info', message, engineId, data);
  }

  warn(message: string, engineId?: string, data?: Record<string, unknown>): void {
    this.log('warn', message, engineId, data);
  }

  error(message: string, engineId?: string, data?: Record<string, unknown>): void {
    this.log('error', message, engineId, data);
  }

  private log(level: LogLevel, message: string, engineId?: string, data?: Record<string, unknown>): void {
    if (this.levelPriority[level] < this.levelPriority[this.minLevel]) {
      return;
    }

    const entry: LogEntry = {
      level,
      message,
      engineId,
      timestamp: new Date(),
      data,
    };

    this.logs.push(entry);

    if (this.logs.length > this.maxLogs) {
      this.logs.shift();
    }
  }

  getLogs(level?: LogLevel, engineId?: string): LogEntry[] {
    return this.logs.filter((entry) => {
      if (level && entry.level !== level) return false;
      if (engineId && entry.engineId !== engineId) return false;
      return true;
    });
  }

  getRecentLogs(count: number): LogEntry[] {
    return this.logs.slice(-count);
  }

  clearLogs(): void {
    this.logs = [];
  }
}

export const engineLogger = new EngineLogger();
