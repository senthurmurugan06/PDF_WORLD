import { ITrace, ITraceStore, MonitoredModule } from './MonitoringTypes';

export class TraceStore implements ITraceStore {
  private traces = new Map<string, ITrace>();
  private maxSize = 50000;

  store(trace: ITrace): void {
    this.traces.set(trace.traceId, trace);
    if (this.traces.size > this.maxSize) {
      const oldestKey = this.traces.keys().next().value;
      if (oldestKey) {
        this.traces.delete(oldestKey);
      }
    }
  }

  get(traceId: string): ITrace | undefined {
    return this.traces.get(traceId);
  }

  query(start: Date, end: Date, module?: MonitoredModule): ITrace[] {
    return Array.from(this.traces.values()).filter((trace) => {
      if (trace.startTime < start || trace.startTime > end) return false;
      if (module) {
        const hasModule = trace.spans.some((s) => s.module === module);
        if (!hasModule) return false;
      }
      return true;
    });
  }

  getByModule(module: MonitoredModule, start: Date, end: Date): ITrace[] {
    return this.query(start, end, module);
  }

  getSlowTraces(thresholdMs: number, start: Date, end: Date): ITrace[] {
    return this.query(start, end).filter((trace) => {
      return trace.duration !== undefined && trace.duration > thresholdMs;
    });
  }

  getErrorTraces(start: Date, end: Date): ITrace[] {
    return this.query(start, end).filter((trace) => trace.status === 'error');
  }

  getCount(): number {
    return this.traces.size;
  }

  clear(): void {
    this.traces.clear();
  }
}

export const traceStore = new TraceStore();
