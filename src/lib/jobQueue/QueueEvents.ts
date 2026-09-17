/**
 * Queue Events
 *
 * Event system for queue operations.
 */

import type {
  QueueEvent,
  QueueEventType,
  QueueEventListener,
  QueueName,
} from './QueueTypes';

// ── Queue Event Emitter ─────────────────────────────────────────

export class QueueEventEmitter {
  private listeners: Map<QueueEventType, Set<QueueEventListener>> = new Map();
  private eventHistory: QueueEvent[] = [];
  private maxHistorySize: number;

  constructor(maxHistorySize: number = 1000) {
    this.maxHistorySize = maxHistorySize;
  }

  /**
   * Subscribe to event type
   */
  on(eventType: QueueEventType, listener: QueueEventListener): () => void {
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
  off(eventType: QueueEventType, listener: QueueEventListener): void {
    const listeners = this.listeners.get(eventType);
    if (listeners) {
      listeners.delete(listener);
    }
  }

  /**
   * Subscribe to all events
   */
  onAny(listener: QueueEventListener): () => void {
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
  emit(event: Omit<QueueEvent, 'timestamp'>): QueueEvent {
    const fullEvent: QueueEvent = {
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
  getHistory(queueName?: QueueName): readonly QueueEvent[] {
    if (queueName) {
      return this.eventHistory.filter(e => e.queueName === queueName);
    }
    return this.eventHistory;
  }

  /**
   * Get recent events
   */
  getRecentEvents(count: number = 10): readonly QueueEvent[] {
    return this.eventHistory.slice(-count);
  }

  /**
   * Get event count
   */
  getEventCount(queueName?: QueueName): number {
    if (queueName) {
      return this.eventHistory.filter(e => e.queueName === queueName).length;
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
  getListenerCount(eventType: QueueEventType): number {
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
  hasListeners(eventType: QueueEventType): boolean {
    return (this.listeners.get(eventType)?.size ?? 0) > 0;
  }

  private getEventTypes(): readonly QueueEventType[] {
    return [
      'job_queued',
      'job_dequeued',
      'job_dispatched',
      'job_completed',
      'job_failed',
      'job_retried',
      'job_cancelled',
      'job_moved_to_dlq',
      'job_scheduled',
      'job_delayed',
      'queue_paused',
      'queue_resumed',
      'queue_drained',
      'queue_purged',
    ];
  }
}

// ── Event Helpers ───────────────────────────────────────────────

/**
 * Create job queued event
 */
export function createJobQueuedEvent(
  jobId: string,
  queueName: QueueName,
  data?: Record<string, unknown>,
): Omit<QueueEvent, 'timestamp'> {
  return { type: 'job_queued', jobId, queueName, data };
}

/**
 * Create job dequeued event
 */
export function createJobDequeuedEvent(
  jobId: string,
  queueName: QueueName,
): Omit<QueueEvent, 'timestamp'> {
  return { type: 'job_dequeued', jobId, queueName };
}

/**
 * Create job dispatched event
 */
export function createJobDispatchedEvent(
  jobId: string,
  queueName: QueueName,
  workerId?: string,
): Omit<QueueEvent, 'timestamp'> {
  return { type: 'job_dispatched', jobId, queueName, data: { workerId } };
}

/**
 * Create job completed event
 */
export function createJobCompletedEvent(
  jobId: string,
  queueName: QueueName,
  durationMs?: number,
): Omit<QueueEvent, 'timestamp'> {
  return { type: 'job_completed', jobId, queueName, data: { durationMs } };
}

/**
 * Create job failed event
 */
export function createJobFailedEvent(
  jobId: string,
  queueName: QueueName,
  reason?: string,
): Omit<QueueEvent, 'timestamp'> {
  return { type: 'job_failed', jobId, queueName, data: { reason } };
}

/**
 * Create job retried event
 */
export function createJobRetriedEvent(
  jobId: string,
  queueName: QueueName,
  attempt: number,
): Omit<QueueEvent, 'timestamp'> {
  return { type: 'job_retried', jobId, queueName, data: { attempt } };
}

/**
 * Create job cancelled event
 */
export function createJobCancelledEvent(
  jobId: string,
  queueName: QueueName,
  reason?: string,
): Omit<QueueEvent, 'timestamp'> {
  return { type: 'job_cancelled', jobId, queueName, data: { reason } };
}

/**
 * Create job moved to DLQ event
 */
export function createJobMovedToDLQEvent(
  jobId: string,
  queueName: QueueName,
  reason: string,
): Omit<QueueEvent, 'timestamp'> {
  return { type: 'job_moved_to_dlq', jobId, queueName, data: { reason } };
}

/**
 * Create queue paused event
 */
export function createQueuePausedEvent(
  queueName: QueueName,
): Omit<QueueEvent, 'timestamp'> {
  return { type: 'queue_paused', jobId: '', queueName };
}

/**
 * Create queue resumed event
 */
export function createQueueResumedEvent(
  queueName: QueueName,
): Omit<QueueEvent, 'timestamp'> {
  return { type: 'queue_resumed', jobId: '', queueName };
}

/**
 * Create queue drained event
 */
export function createQueueDrainedEvent(
  queueName: QueueName,
  jobsDrained: number,
): Omit<QueueEvent, 'timestamp'> {
  return { type: 'queue_drained', jobId: '', queueName, data: { jobsDrained } };
}

/**
 * Create queue purged event
 */
export function createQueuePurgedEvent(
  queueName: QueueName,
  jobsPurged: number,
): Omit<QueueEvent, 'timestamp'> {
  return { type: 'queue_purged', jobId: '', queueName, data: { jobsPurged } };
}

/**
 * Format event for logging
 */
export function formatQueueEvent(event: QueueEvent): string {
  const timestamp = event.timestamp.toISOString();
  const data = event.data ? ` ${JSON.stringify(event.data)}` : '';
  return `${timestamp} ${event.type} [${event.queueName}] (${event.jobId})${data}`;
}
