import { ILogEntry, ILogStore, LogLevel, MonitoredModule } from './MonitoringTypes';

export class LogStore implements ILogStore {
  private logs: ILogEntry[] = [];
  private maxSize = 500000;

  store(log: ILogEntry): void {
    this.logs.push(log);
    if (this.logs.length > this.maxSize) {
      this.logs.shift();
    }
  }

  storeBatch(logs: ILogEntry[]): void {
    for (const log of logs) {
      this.store(log);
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

  getByLevel(level: LogLevel, start: Date, end: Date): ILogEntry[] {
    return this.query(start, end, level);
  }

  getByModule(module: MonitoredModule, start: Date, end: Date): ILogEntry[] {
    return this.query(start, end, undefined, module);
  }

  search(query: string, start: Date, end: Date): ILogEntry[] {
    const lowerQuery = query.toLowerCase();
    return this.logs.filter((log) => {
      if (log.timestamp < start || log.timestamp > end) return false;
      return log.message.toLowerCase().includes(lowerQuery);
    });
  }

  getErrors(start: Date, end: Date): ILogEntry[] {
    return this.query(start, end, 'error');
  }

  getFatals(start: Date, end: Date): ILogEntry[] {
    return this.query(start, end, 'fatal');
  }

  getCount(): number {
    return this.logs.length;
  }

  clear(): void {
    this.logs = [];
  }
}

export const logStore = new LogStore();
