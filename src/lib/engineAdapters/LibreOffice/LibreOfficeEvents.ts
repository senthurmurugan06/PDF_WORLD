// ============================================================
// LibreOffice Adapter Events
// Event system for adapter lifecycle and monitoring
// ============================================================

import type {
  LibreOfficeHealthStatus,
  LibreOfficeConversionMetrics,
} from './LibreOfficeTypes';

export type LibreOfficeEventType =
  | 'AdapterConnected'
  | 'AdapterDisconnected'
  | 'ConversionStarted'
  | 'ConversionCompleted'
  | 'ConversionFailed'
  | 'RetryStarted'
  | 'HealthChanged'
  | 'CircuitBreakerOpened'
  | 'CircuitBreakerClosed';

export interface LibreOfficeEvent {
  readonly type: LibreOfficeEventType;
  readonly timestamp: Date;
  readonly adapterId: string;
  readonly data?: Record<string, unknown>;
}

export type LibreOfficeEventHandler = (event: LibreOfficeEvent) => void;

export class LibreOfficeEventEmitter {
  private handlers = new Map<LibreOfficeEventType, Set<LibreOfficeEventHandler>>();

  on(event: LibreOfficeEventType, handler: LibreOfficeEventHandler): () => void {
    if (!this.handlers.has(event)) {
      this.handlers.set(event, new Set());
    }
    this.handlers.get(event)!.add(handler);

    return () => {
      this.handlers.get(event)?.delete(handler);
    };
  }

  onAll(handler: LibreOfficeEventHandler): () => void {
    const unsubscribes: Array<() => void> = [];
    const events: LibreOfficeEventType[] = [
      'AdapterConnected', 'AdapterDisconnected',
      'ConversionStarted', 'ConversionCompleted', 'ConversionFailed',
      'RetryStarted', 'HealthChanged',
      'CircuitBreakerOpened', 'CircuitBreakerClosed',
    ];
    for (const event of events) {
      unsubscribes.push(this.on(event, handler));
    }
    return () => {
      for (const unsub of unsubscribes) unsub();
    };
  }

  emit(event: LibreOfficeEvent): void {
    const handlers = this.handlers.get(event.type);
    if (handlers) {
      for (const handler of handlers) {
        try {
          handler(event);
        } catch {
          // Swallow errors in event handlers
        }
      }
    }
  }

  clear(): void {
    this.handlers.clear();
  }

  handlerCount(event: LibreOfficeEventType): number {
    return this.handlers.get(event)?.size || 0;
  }

  emitConnected(adapterId: string, version?: string): void {
    this.emit({
      type: 'AdapterConnected',
      timestamp: new Date(),
      adapterId,
      data: { version },
    });
  }

  emitDisconnected(adapterId: string): void {
    this.emit({
      type: 'AdapterDisconnected',
      timestamp: new Date(),
      adapterId,
    });
  }

  emitConversionStarted(adapterId: string, jobId: string, inputFormat: string): void {
    this.emit({
      type: 'ConversionStarted',
      timestamp: new Date(),
      adapterId,
      data: { jobId, inputFormat },
    });
  }

  emitConversionCompleted(
    adapterId: string,
    jobId: string,
    metrics: LibreOfficeConversionMetrics
  ): void {
    this.emit({
      type: 'ConversionCompleted',
      timestamp: new Date(),
      adapterId,
      data: { jobId, ...metrics },
    });
  }

  emitConversionFailed(adapterId: string, jobId: string, error: string): void {
    this.emit({
      type: 'ConversionFailed',
      timestamp: new Date(),
      adapterId,
      data: { jobId, error },
    });
  }

  emitRetryStarted(adapterId: string, attempt: number, reason: string): void {
    this.emit({
      type: 'RetryStarted',
      timestamp: new Date(),
      adapterId,
      data: { attempt, reason },
    });
  }

  emitHealthChanged(
    adapterId: string,
    oldStatus: LibreOfficeHealthStatus,
    newStatus: LibreOfficeHealthStatus
  ): void {
    this.emit({
      type: 'HealthChanged',
      timestamp: new Date(),
      adapterId,
      data: { oldStatus, newStatus },
    });
  }

  emitCircuitBreakerOpened(adapterId: string, failures: number): void {
    this.emit({
      type: 'CircuitBreakerOpened',
      timestamp: new Date(),
      adapterId,
      data: { failures },
    });
  }

  emitCircuitBreakerClosed(adapterId: string): void {
    this.emit({
      type: 'CircuitBreakerClosed',
      timestamp: new Date(),
      adapterId,
    });
  }
}
