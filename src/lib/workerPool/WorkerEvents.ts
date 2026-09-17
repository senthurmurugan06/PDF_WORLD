/**
 * Worker Events
 *
 * Event system for worker pool operations.
 */

import type {
  WorkerEvent,
  WorkerEventType,
  WorkerEventListener,
} from './WorkerTypes';

// ── Worker Event Emitter ────────────────────────────────────────

export class WorkerEventEmitter {
  private listeners: Map<WorkerEventType, Set<WorkerEventListener>> = new Map();
  private eventHistory: WorkerEvent[] = [];
  private maxHistorySize: number;

  constructor(maxHistorySize: number = 1000) {
    this.maxHistorySize = maxHistorySize;
  }

  /**
   * Subscribe to event type
   */
  on(eventType: WorkerEventType, listener: WorkerEventListener): () => void {
    if (!this.listeners.has(eventType)) {
      this.listeners.set(eventType, new Set());
    }

    this.listeners.get(eventType)!.add(listener);

    return () => {
      this.off(eventType, listener);
    };
  }

  /**
   * Unsubscribe from event type
   */
  off(eventType: WorkerEventType, listener: WorkerEventListener): void {
    const listeners = this.listeners.get(eventType);
    if (listeners) {
      listeners.delete(listener);
    }
  }

  /**
   * Subscribe to all events
   */
  onAny(listener: WorkerEventListener): () => void {
    const unsubscribers: Array<() => void> = [];

    for (const eventType of this.getEventTypes()) {
      unsubscribers.push(this.on(eventType, listener));
    }

    return () => {
      unsubscribers.forEach(unsub => unsub());
    };
  }

  /**
   * Emit event
   */
  emit(event: Omit<WorkerEvent, 'timestamp'>): WorkerEvent {
    const fullEvent: WorkerEvent = {
      ...event,
      timestamp: new Date(),
    };

    this.eventHistory.push(fullEvent);
    if (this.eventHistory.length > this.maxHistorySize) {
      this.eventHistory.shift();
    }

    const listeners = this.listeners.get(event.type);
    if (listeners) {
      for (const listener of listeners) {
        try {
          listener(fullEvent);
        } catch (error) {
          console.error(`Error in event listener for ${event.type}:`, error);
        }
      }
    }

    return fullEvent;
  }

  /**
   * Get event history
   */
  getHistory(workerId?: string): readonly WorkerEvent[] {
    if (workerId) {
      return this.eventHistory.filter(e => e.workerId === workerId);
    }
    return this.eventHistory;
  }

  /**
   * Get recent events
   */
  getRecentEvents(count: number = 10): readonly WorkerEvent[] {
    return this.eventHistory.slice(-count);
  }

  /**
   * Get event count
   */
  getEventCount(workerId?: string): number {
    if (workerId) {
      return this.eventHistory.filter(e => e.workerId === workerId).length;
    }
    return this.eventHistory.length;
  }

  /**
   * Clear event history
   */
  clearHistory(): void {
    this.eventHistory = [];
  }

  /**
   * Clear all listeners
   */
  clearListeners(): void {
    this.listeners.clear();
  }

  /**
   * Get listener count for event type
   */
  getListenerCount(eventType: WorkerEventType): number {
    return this.listeners.get(eventType)?.size ?? 0;
  }

  /**
   * Get total listener count
   */
  getTotalListenerCount(): number {
    let count = 0;
    for (const listeners of this.listeners.values()) {
      count += listeners.size;
    }
    return count;
  }

  /**
   * Check if event type has listeners
   */
  hasListeners(eventType: WorkerEventType): boolean {
    return (this.listeners.get(eventType)?.size ?? 0) > 0;
  }

  private getEventTypes(): readonly WorkerEventType[] {
    return [
      'worker_registered',
      'worker_removed',
      'worker_heartbeat',
      'worker_assigned',
      'worker_released',
      'worker_failed',
      'worker_recovered',
      'worker_restarted',
      'worker_drained',
      'worker_paused',
      'worker_resumed',
      'scaling_started',
      'scaling_completed',
      'health_changed',
      'allocation_failed',
    ];
  }
}

// ── Event Helpers ───────────────────────────────────────────────

/**
 * Create worker registered event
 */
export function createWorkerRegisteredEvent(
  workerId: string,
  data?: Record<string, unknown>,
): Omit<WorkerEvent, 'timestamp'> {
  return { type: 'worker_registered', workerId, data };
}

/**
 * Create worker removed event
 */
export function createWorkerRemovedEvent(
  workerId: string,
  reason?: string,
): Omit<WorkerEvent, 'timestamp'> {
  return { type: 'worker_removed', workerId, data: { reason } };
}

/**
 * Create worker heartbeat event
 */
export function createWorkerHeartbeatEvent(
  workerId: string,
  data?: Record<string, unknown>,
): Omit<WorkerEvent, 'timestamp'> {
  return { type: 'worker_heartbeat', workerId, data };
}

/**
 * Create worker assigned event
 */
export function createWorkerAssignedEvent(
  workerId: string,
  jobId: string,
): Omit<WorkerEvent, 'timestamp'> {
  return { type: 'worker_assigned', workerId, data: { jobId } };
}

/**
 * Create worker released event
 */
export function createWorkerReleasedEvent(
  workerId: string,
  jobId: string,
  success: boolean,
): Omit<WorkerEvent, 'timestamp'> {
  return { type: 'worker_released', workerId, data: { jobId, success } };
}

/**
 * Create worker failed event
 */
export function createWorkerFailedEvent(
  workerId: string,
  reason: string,
): Omit<WorkerEvent, 'timestamp'> {
  return { type: 'worker_failed', workerId, data: { reason } };
}

/**
 * Create worker recovered event
 */
export function createWorkerRecoveredEvent(
  workerId: string,
): Omit<WorkerEvent, 'timestamp'> {
  return { type: 'worker_recovered', workerId };
}

/**
 * Create worker restarted event
 */
export function createWorkerRestartedEvent(
  workerId: string,
): Omit<WorkerEvent, 'timestamp'> {
  return { type: 'worker_restarted', workerId };
}

/**
 * Create worker drained event
 */
export function createWorkerDrainedEvent(
  workerId: string,
): Omit<WorkerEvent, 'timestamp'> {
  return { type: 'worker_drained', workerId };
}

/**
 * Create scaling started event
 */
export function createScalingStartedEvent(
  workerId: string,
  action: string,
): Omit<WorkerEvent, 'timestamp'> {
  return { type: 'scaling_started', workerId, data: { action } };
}

/**
 * Create scaling completed event
 */
export function createScalingCompletedEvent(
  workerId: string,
  action: string,
  success: boolean,
): Omit<WorkerEvent, 'timestamp'> {
  return { type: 'scaling_completed', workerId, data: { action, success } };
}

/**
 * Create health changed event
 */
export function createHealthChangedEvent(
  workerId: string,
  oldScore: number,
  newScore: number,
): Omit<WorkerEvent, 'timestamp'> {
  return { type: 'health_changed', workerId, data: { oldScore, newScore } };
}

/**
 * Format event for logging
 */
export function formatWorkerEvent(event: WorkerEvent): string {
  const timestamp = event.timestamp.toISOString();
  const data = event.data ? ` ${JSON.stringify(event.data)}` : '';
  return `${timestamp} ${event.type} (${event.workerId})${data}`;
}
