import { IMetric, ITrace, IAlert, IHealthCheck } from './MonitoringTypes';

export type MonitoringEventType =
  | 'MetricCollected'
  | 'TraceStarted'
  | 'TraceCompleted'
  | 'AlertTriggered'
  | 'HealthChanged';

export interface IMonitoringEvent {
  type: MonitoringEventType;
  timestamp: Date;
  data: Record<string, unknown>;
}

type EventListener = (event: IMonitoringEvent) => void;

export class MonitoringEventEmitter {
  private listeners = new Map<string, Set<EventListener>>();

  on(event: string, listener: EventListener): void {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    this.listeners.get(event)!.add(listener);
  }

  off(event: string, listener: EventListener): void {
    const eventListeners = this.listeners.get(event);
    if (eventListeners) {
      eventListeners.delete(listener);
    }
  }

  emit(event: string, data: IMonitoringEvent): void {
    const eventListeners = this.listeners.get(event);
    if (eventListeners) {
      for (const listener of eventListeners) {
        try {
          listener(data);
        } catch (error) {
          console.error(`Error in monitoring event listener for ${event}:`, error);
        }
      }
    }
  }

  removeAllListeners(event?: string): void {
    if (event) {
      this.listeners.delete(event);
    } else {
      this.listeners.clear();
    }
  }
}

export class MonitoringEventManager {
  private emitter = new MonitoringEventEmitter();

  emitMetricCollected(metric: IMetric): void {
    this.emit('MetricCollected', {
      type: 'MetricCollected',
      timestamp: new Date(),
      data: { metric },
    });
  }

  emitTraceStarted(trace: ITrace): void {
    this.emit('TraceStarted', {
      type: 'TraceStarted',
      timestamp: new Date(),
      data: { traceId: trace.traceId, rootSpanName: trace.rootSpan.name },
    });
  }

  emitTraceCompleted(trace: ITrace): void {
    this.emit('TraceCompleted', {
      type: 'TraceCompleted',
      timestamp: new Date(),
      data: { traceId: trace.traceId, duration: trace.duration, status: trace.status },
    });
  }

  emitAlertTriggered(alert: IAlert): void {
    this.emit('AlertTriggered', {
      type: 'AlertTriggered',
      timestamp: new Date(),
      data: { alertId: alert.id, severity: alert.severity, module: alert.module },
    });
  }

  emitHealthChanged(health: IHealthCheck): void {
    this.emit('HealthChanged', {
      type: 'HealthChanged',
      timestamp: new Date(),
      data: { module: health.module, status: health.status },
    });
  }

  on(event: MonitoringEventType | string, listener: EventListener): void {
    this.emitter.on(event, listener);
  }

  off(event: MonitoringEventType | string, listener: EventListener): void {
    this.emitter.off(event, listener);
  }

  removeAllListeners(): void {
    this.emitter.removeAllListeners();
  }

  private emit(event: string, data: IMonitoringEvent): void {
    this.emitter.emit(event, data);
  }
}

export const monitoringEventManager = new MonitoringEventManager();
