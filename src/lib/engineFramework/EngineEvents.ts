import { EngineEventType, IEngineEvent } from './EngineTypes';

type EventListener = (...args: unknown[]) => void;

export class EngineEventEmitter {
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

  emit(event: string, ...args: unknown[]): void {
    const eventListeners = this.listeners.get(event);
    if (eventListeners) {
      for (const listener of eventListeners) {
        try {
          listener(...args);
        } catch (error) {
          console.error(`Error in event listener for ${event}:`, error);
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

  listenerCount(event: string): number {
    return this.listeners.get(event)?.size || 0;
  }
}

export class EngineEventManager {
  private emitter = new EngineEventEmitter();

  emitEngineRegistered(engineId: string, data?: Record<string, unknown>): void {
    this.emit('EngineRegistered', {
      type: 'EngineRegistered',
      engineId,
      timestamp: new Date(),
      data,
    });
  }

  emitEngineRemoved(engineId: string, data?: Record<string, unknown>): void {
    this.emit('EngineRemoved', {
      type: 'EngineRemoved',
      engineId,
      timestamp: new Date(),
      data,
    });
  }

  emitEngineStarted(engineId: string, data?: Record<string, unknown>): void {
    this.emit('EngineStarted', {
      type: 'EngineStarted',
      engineId,
      timestamp: new Date(),
      data,
    });
  }

  emitEngineStopped(engineId: string, data?: Record<string, unknown>): void {
    this.emit('EngineStopped', {
      type: 'EngineStopped',
      engineId,
      timestamp: new Date(),
      data,
    });
  }

  emitEngineFailed(engineId: string, error: Error, data?: Record<string, unknown>): void {
    this.emit('EngineFailed', {
      type: 'EngineFailed',
      engineId,
      timestamp: new Date(),
      data: { ...data, error: error.message },
    });
  }

  emitEngineRecovered(engineId: string, data?: Record<string, unknown>): void {
    this.emit('EngineRecovered', {
      type: 'EngineRecovered',
      engineId,
      timestamp: new Date(),
      data,
    });
  }

  emitMetricsUpdated(engineId: string, data?: Record<string, unknown>): void {
    this.emit('MetricsUpdated', {
      type: 'MetricsUpdated',
      engineId,
      timestamp: new Date(),
      data,
    });
  }

  on(event: EngineEventType | string, listener: (event: IEngineEvent) => void): void {
    this.emitter.on(event, listener as EventListener);
  }

  off(event: EngineEventType | string, listener: (event: IEngineEvent) => void): void {
    this.emitter.off(event, listener as EventListener);
  }

  removeAllListeners(): void {
    this.emitter.removeAllListeners();
  }

  private emit(event: string, data: IEngineEvent): void {
    this.emitter.emit(event, data);
  }
}

export const engineEventManager = new EngineEventManager();
