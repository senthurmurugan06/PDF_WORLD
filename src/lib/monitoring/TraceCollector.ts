import { ITrace, ITraceSpan, ITraceEvent, MonitoredModule } from './MonitoringTypes';

export class TraceCollector {
  private traces = new Map<string, ITrace>();
  private activeSpans = new Map<string, ITraceSpan>();
  private maxTraces = 10000;

  startTrace(traceId: string, rootSpanName: string, module: MonitoredModule): string {
    const rootSpan: ITraceSpan = {
      traceId,
      spanId: this.generateSpanId(),
      name: rootSpanName,
      module,
      startTime: new Date(),
      status: 'ok',
      attributes: {},
      events: [],
    };

    const trace: ITrace = {
      traceId,
      spans: [rootSpan],
      startTime: new Date(),
      status: 'ok',
      rootSpan,
    };

    this.traces.set(traceId, trace);
    this.activeSpans.set(rootSpan.spanId, rootSpan);

    if (this.traces.size > this.maxTraces) {
      const oldestKey = this.traces.keys().next().value;
      if (oldestKey) {
        this.traces.delete(oldestKey);
      }
    }

    return rootSpan.spanId;
  }

  startSpan(traceId: string, parentSpanId: string, name: string, module: MonitoredModule): string {
    const trace = this.traces.get(traceId);
    if (!trace) {
      throw new Error(`Trace not found: ${traceId}`);
    }

    const span: ITraceSpan = {
      traceId,
      spanId: this.generateSpanId(),
      parentSpanId,
      name,
      module,
      startTime: new Date(),
      status: 'ok',
      attributes: {},
      events: [],
    };

    trace.spans.push(span);
    this.activeSpans.set(span.spanId, span);

    return span.spanId;
  }

  endSpan(spanId: string, status: 'ok' | 'error' = 'ok'): void {
    const span = this.activeSpans.get(spanId);
    if (!span) {
      return;
    }

    span.endTime = new Date();
    span.duration = span.endTime.getTime() - span.startTime.getTime();
    span.status = status;

    this.activeSpans.delete(spanId);

    const trace = this.traces.get(span.traceId);
    if (trace) {
      this.updateTraceStatus(trace);
    }
  }

  addEvent(spanId: string, event: ITraceEvent): void {
    const span = this.activeSpans.get(spanId);
    if (span) {
      span.events.push(event);
    }
  }

  setAttribute(spanId: string, key: string, value: string): void {
    const span = this.activeSpans.get(spanId);
    if (span) {
      span.attributes[key] = value;
    }
  }

  getTrace(traceId: string): ITrace | undefined {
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

  getActiveSpans(): ITraceSpan[] {
    return Array.from(this.activeSpans.values());
  }

  getTraceCount(): number {
    return this.traces.size;
  }

  clear(): void {
    this.traces.clear();
    this.activeSpans.clear();
  }

  private generateSpanId(): string {
    return `span-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
  }

  private updateTraceStatus(trace: ITrace): void {
    const hasError = trace.spans.some((s) => s.status === 'error');
    trace.status = hasError ? 'error' : 'ok';

    const allEnded = trace.spans.every((s) => s.endTime !== undefined);
    if (allEnded) {
      trace.endTime = new Date();
      trace.duration = trace.endTime.getTime() - trace.startTime.getTime();
    }
  }
}

export const traceCollector = new TraceCollector();
