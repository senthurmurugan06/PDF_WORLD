import { IBenchmarkRun, IRegression, IEngineRanking, IBaseline } from './BenchmarkTypes';

export type BenchmarkEventType =
  | 'BenchmarkStarted'
  | 'BenchmarkCompleted'
  | 'RegressionDetected'
  | 'BaselineUpdated'
  | 'EngineRankChanged';

import type { IBenchmarkEvent } from './BenchmarkTypes';

type EventListener = (event: IBenchmarkEvent) => void;

export class BenchmarkEventEmitter {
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

  emit(event: string, data: IBenchmarkEvent): void {
    const eventListeners = this.listeners.get(event);
    if (eventListeners) {
      for (const listener of eventListeners) {
        try {
          listener(data);
        } catch (error) {
          console.error(`Error in benchmark event listener for ${event}:`, error);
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

export class BenchmarkEventManager {
  private emitter = new BenchmarkEventEmitter();

  emitBenchmarkStarted(run: IBenchmarkRun): void {
    this.emit('BenchmarkStarted', {
      type: 'BenchmarkStarted',
      timestamp: new Date(),
      data: { runId: run.id, type: run.type, engineIds: run.engineIds },
    });
  }

  emitBenchmarkCompleted(run: IBenchmarkRun): void {
    this.emit('BenchmarkCompleted', {
      type: 'BenchmarkCompleted',
      timestamp: new Date(),
      data: { runId: run.id, duration: run.duration, resultCount: run.results.length },
    });
  }

  emitRegressionDetected(regression: IRegression): void {
    this.emit('RegressionDetected', {
      type: 'RegressionDetected',
      timestamp: new Date(),
      data: { regressionId: regression.id, engineId: regression.engineId, severity: regression.severity },
    });
  }

  emitBaselineUpdated(baseline: IBaseline): void {
    this.emit('BaselineUpdated', {
      type: 'BaselineUpdated',
      timestamp: new Date(),
      data: { engineId: baseline.engineId, operation: baseline.operation },
    });
  }

  emitEngineRankChanged(rankings: IEngineRanking[]): void {
    this.emit('EngineRankChanged', {
      type: 'EngineRankChanged',
      timestamp: new Date(),
      data: { rankings },
    });
  }

  on(event: BenchmarkEventType | string, listener: EventListener): void {
    this.emitter.on(event, listener);
  }

  off(event: BenchmarkEventType | string, listener: EventListener): void {
    this.emitter.off(event, listener);
  }

  removeAllListeners(): void {
    this.emitter.removeAllListeners();
  }

  private emit(event: string, data: IBenchmarkEvent): void {
    this.emitter.emit(event, data);
  }
}

export const benchmarkEventManager = new BenchmarkEventManager();
