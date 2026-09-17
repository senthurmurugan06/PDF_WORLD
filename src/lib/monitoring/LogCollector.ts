import { ILogEntry, LogLevel, MonitoredModule } from './MonitoringTypes';

export class LogCollector {
  private logs: ILogEntry[] = [];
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

  trace(message: string, module: MonitoredModule, attributes: Record<string, string> = {}): void {
    this.log('trace', message, module, attributes);
  }

  debug(message: string, module: MonitoredModule, attributes: Record<string, string> = {}): void {
    this.log('debug', message, module, attributes);
  }

  info(message: string, module: MonitoredModule, attributes: Record<string, string> = {}): void {
    this.log('info', message, module, attributes);
  }

  warn(message: string, module: MonitoredModule, attributes: Record<string, string> = {}): void {
    this.log('warn', message, module, attributes);
  }

  error(message: string, module: MonitoredModule, attributes: Record<string, string> = {}): void {
    this.log('error', message, module, attributes);
  }

  fatal(message: string, module: MonitoredModule, attributes: Record<string, string> = {}): void {
    this.log('fatal', message, module, attributes);
  }

  collect(entry: ILogEntry): void {
    if (this.levelPriority[entry.level] < this.levelPriority[this.minLevel]) {
      return;
    }

    this.logs.push(entry);

    if (this.logs.length > this.maxLogs) {
      this.logs.shift();
    }
  }

  query(start: Date, end: Date, level?: LogLevel, module?: MonitoredModule): ILogEntry[] {
    return this.logs.filter((log) => {
      if (log.timestamp < start || log.timestamp > end) return false;
      if (level && log.level !== level) return false;
      if (module && log.module !== module) return false;
      return true;
    });
  }

  search(query: string, start: Date, end: Date): ILogEntry[] {
    const lowerQuery = query.toLowerCase();
    return this.logs.filter((log) => {
      if (log.timestamp < start || log.timestamp > end) return false;
      return log.message.toLowerCase().includes(lowerQuery);
    });
  }

  getRecent(count: number): ILogEntry[] {
    return this.logs.slice(-count);
  }

  getLogCount(): number {
    return this.logs.length;
  }

  clear(): void {
    this.logs = [];
  }

  private log(level: LogLevel, message: string, module: MonitoredModule, attributes: Record<string, string>): void {
    const entry: ILogEntry = {
      level,
      message,
      module,
      timestamp: new Date(),
      attributes,
    };

    this.collect(entry);
  }
}

export const logCollector = new LogCollector();
