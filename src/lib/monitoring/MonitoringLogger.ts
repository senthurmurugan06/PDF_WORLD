import { LogLevel, MonitoredModule } from './MonitoringTypes';

export type { LogLevel, MonitoredModule };

interface LogEntry {
  level: LogLevel;
  message: string;
  module: MonitoredModule;
  timestamp: Date;
  traceId?: string;
  executionId?: string;
  data?: Record<string, unknown>;
}

export class MonitoringLogger {
  private logs: LogEntry[] = [];
  private maxLogs = 100000;
  private minLevel: LogLevel = 'info';

  private levelPriority: Record<LogLevel, number> = {
    trace: 0,
    debug: 1,
    info: 2,
    warn: 3,
    error: 4,
    fatal: 5,
  };

  setMinLevel(level: LogLevel): void {
    this.minLevel = level;
  }

  trace(message: string, module: MonitoredModule, data?: Record<string, unknown>): void {
    this.log('trace', message, module, data);
  }

  debug(message: string, module: MonitoredModule, data?: Record<string, unknown>): void {
    this.log('debug', message, module, data);
  }

  info(message: string, module: MonitoredModule, data?: Record<string, unknown>): void {
    this.log('info', message, module, data);
  }

  warn(message: string, module: MonitoredModule, data?: Record<string, unknown>): void {
    this.log('warn', message, module, data);
  }

  error(message: string, module: MonitoredModule, data?: Record<string, unknown>): void {
    this.log('error', message, module, data);
  }

  fatal(message: string, module: MonitoredModule, data?: Record<string, unknown>): void {
    this.log('fatal', message, module, data);
  }

  withContext(traceId: string, executionId?: string): ContextLogger {
    return new ContextLogger(this, traceId, executionId);
  }

  getLogs(level?: LogLevel, module?: MonitoredModule): LogEntry[] {
    return this.logs.filter((entry) => {
      if (level && entry.level !== level) return false;
      if (module && entry.module !== module) return false;
      return true;
    });
  }

  getRecentLogs(count: number): LogEntry[] {
    return this.logs.slice(-count);
  }

  getLogCount(): number {
    return this.logs.length;
  }

  clearLogs(): void {
    this.logs = [];
  }

  private log(level: LogLevel, message: string, module: MonitoredModule, data?: Record<string, unknown>): void {
    if (this.levelPriority[level] < this.levelPriority[this.minLevel]) {
      return;
    }

    const entry: LogEntry = {
      level,
      message,
      module,
      timestamp: new Date(),
      data,
    };

    this.logs.push(entry);

    if (this.logs.length > this.maxLogs) {
      this.logs.shift();
    }
  }
}

export class ContextLogger {
  private logger: MonitoringLogger;
  private traceId: string;
  private executionId?: string;

  constructor(logger: MonitoringLogger, traceId: string, executionId?: string) {
    this.logger = logger;
    this.traceId = traceId;
    this.executionId = executionId;
  }

  trace(message: string, module: MonitoredModule, data?: Record<string, unknown>): void {
    this.logger.trace(message, module, { ...data, traceId: this.traceId, executionId: this.executionId });
  }

  debug(message: string, module: MonitoredModule, data?: Record<string, unknown>): void {
    this.logger.debug(message, module, { ...data, traceId: this.traceId, executionId: this.executionId });
  }

  info(message: string, module: MonitoredModule, data?: Record<string, unknown>): void {
    this.logger.info(message, module, { ...data, traceId: this.traceId, executionId: this.executionId });
  }

  warn(message: string, module: MonitoredModule, data?: Record<string, unknown>): void {
    this.logger.warn(message, module, { ...data, traceId: this.traceId, executionId: this.executionId });
  }

  error(message: string, module: MonitoredModule, data?: Record<string, unknown>): void {
    this.logger.error(message, module, { ...data, traceId: this.traceId, executionId: this.executionId });
  }

  fatal(message: string, module: MonitoredModule, data?: Record<string, unknown>): void {
    this.logger.fatal(message, module, { ...data, traceId: this.traceId, executionId: this.executionId });
  }
}

export const monitoringLogger = new MonitoringLogger();
