export type BenchmarkLogLevel = 'debug' | 'info' | 'warn' | 'error';

interface BenchmarkLogEntry {
  level: BenchmarkLogLevel;
  message: string;
  timestamp: Date;
  data?: Record<string, unknown>;
}

export class BenchmarkLogger {
  private logs: BenchmarkLogEntry[] = [];
  private maxLogs = 10000;
  private minLevel: BenchmarkLogLevel = 'info';

  private levelPriority: Record<BenchmarkLogLevel, number> = {
    debug: 0,
    info: 1,
    warn: 2,
    error: 3,
  };

  setMinLevel(level: BenchmarkLogLevel): void {
    this.minLevel = level;
  }

  debug(message: string, data?: Record<string, unknown>): void {
    this.log('debug', message, data);
  }

  info(message: string, data?: Record<string, unknown>): void {
    this.log('info', message, data);
  }

  warn(message: string, data?: Record<string, unknown>): void {
    this.log('warn', message, data);
  }

  error(message: string, data?: Record<string, unknown>): void {
    this.log('error', message, data);
  }

  private log(level: BenchmarkLogLevel, message: string, data?: Record<string, unknown>): void {
    if (this.levelPriority[level] < this.levelPriority[this.minLevel]) {
      return;
    }

    const entry: BenchmarkLogEntry = {
      level,
      message,
      timestamp: new Date(),
      data,
    };

    this.logs.push(entry);

    if (this.logs.length > this.maxLogs) {
      this.logs.shift();
    }
  }

  getLogs(level?: BenchmarkLogLevel): BenchmarkLogEntry[] {
    if (level) {
      return this.logs.filter((l) => l.level === level);
    }
    return [...this.logs];
  }

  getRecentLogs(count: number): BenchmarkLogEntry[] {
    return this.logs.slice(-count);
  }

  getLogCount(): number {
    return this.logs.length;
  }

  clearLogs(): void {
    this.logs = [];
  }
}

export const benchmarkLogger = new BenchmarkLogger();
