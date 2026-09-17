/**
 * Event Publisher
 *
 * Publishes and manages pipeline events using Observer pattern.
 */

import type {
  PipelineEvent,
  PipelineEventType,
  PipelineEventListener,
  PipelineStageId,
} from './PipelineTypes';

// ── Event Publisher ─────────────────────────────────────────────

export class EventPublisher {
  private listeners: Map<PipelineEventType, Set<PipelineEventListener>> = new Map();
  private eventHistory: PipelineEvent[] = [];
  private maxHistorySize: number;

  constructor(maxHistorySize: number = 1000) {
    this.maxHistorySize = maxHistorySize;
  }

  /**
   * Subscribe to event type
   */
  on(eventType: PipelineEventType, listener: PipelineEventListener): () => void {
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
  off(eventType: PipelineEventType, listener: PipelineEventListener): void {
    const listeners = this.listeners.get(eventType);
    if (listeners) {
      listeners.delete(listener);
    }
  }

  /**
   * Subscribe to all events
   */
  onAny(listener: PipelineEventListener): () => void {
    const unsubscribers: Array<() => void> = [];

    for (const eventType of this.getEventTypes()) {
      unsubscribers.push(this.on(eventType, listener));
    }

    return () => {
      unsubscribers.forEach(unsub => unsub());
    };
  }

  /**
   * Publish event
   */
  publish(event: Omit<PipelineEvent, 'timestamp'>): PipelineEvent {
    const fullEvent: PipelineEvent = {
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
   * Publish event asynchronously
   */
  async publishAsync(event: Omit<PipelineEvent, 'timestamp'>): Promise<PipelineEvent> {
    return this.publish(event);
  }

  /**
   * Get event history
   */
  getHistory(jobId?: string): readonly PipelineEvent[] {
    if (jobId) {
      return this.eventHistory.filter(e => e.jobId === jobId);
    }
    return this.eventHistory;
  }

  /**
   * Get recent events
   */
  getRecentEvents(count: number = 10): readonly PipelineEvent[] {
    return this.eventHistory.slice(-count);
  }

  /**
   * Get event count
   */
  getEventCount(jobId?: string): number {
    if (jobId) {
      return this.eventHistory.filter(e => e.jobId === jobId).length;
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
  getListenerCount(eventType: PipelineEventType): number {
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
  hasListeners(eventType: PipelineEventType): boolean {
    return (this.listeners.get(eventType)?.size ?? 0) > 0;
  }

  private getEventTypes(): readonly PipelineEventType[] {
    return [
      'job_created',
      'job_queued',
      'job_started',
      'stage_started',
      'stage_completed',
      'stage_failed',
      'analysis_completed',
      'engine_selected',
      'worker_assigned',
      'conversion_started',
      'conversion_completed',
      'validation_passed',
      'validation_failed',
      'retry_started',
      'retry_completed',
      'job_cancelled',
      'job_failed',
      'job_completed',
      'progress_updated',
    ];
  }
}

// ── Event Helpers ───────────────────────────────────────────────

/**
 * Create job created event
 */
export function createJobCreatedEvent(
  jobId: string,
  data?: Record<string, unknown>,
): Omit<PipelineEvent, 'timestamp'> {
  return { type: 'job_created', jobId, data };
}

/**
 * Create job queued event
 */
export function createJobQueuedEvent(
  jobId: string,
  data?: Record<string, unknown>,
): Omit<PipelineEvent, 'timestamp'> {
  return { type: 'job_queued', jobId, data };
}

/**
 * Create stage started event
 */
export function createStageStartedEvent(
  jobId: string,
  stage: PipelineStageId,
  data?: Record<string, unknown>,
): Omit<PipelineEvent, 'timestamp'> {
  return { type: 'stage_started', jobId, stage, data };
}

/**
 * Create stage completed event
 */
export function createStageCompletedEvent(
  jobId: string,
  stage: PipelineStageId,
  data?: Record<string, unknown>,
): Omit<PipelineEvent, 'timestamp'> {
  return { type: 'stage_completed', jobId, stage, data };
}

/**
 * Create stage failed event
 */
export function createStageFailedEvent(
  jobId: string,
  stage: PipelineStageId,
  error?: string,
): Omit<PipelineEvent, 'timestamp'> {
  return {
    type: 'stage_failed',
    jobId,
    stage,
    data: { error },
  };
}

/**
 * Create job completed event
 */
export function createJobCompletedEvent(
  jobId: string,
  data?: Record<string, unknown>,
): Omit<PipelineEvent, 'timestamp'> {
  return { type: 'job_completed', jobId, data };
}

/**
 * Create job failed event
 */
export function createJobFailedEvent(
  jobId: string,
  error?: string,
): Omit<PipelineEvent, 'timestamp'> {
  return {
    type: 'job_failed',
    jobId,
    data: { error },
  };
}

/**
 * Create job cancelled event
 */
export function createJobCancelledEvent(
  jobId: string,
  reason?: string,
): Omit<PipelineEvent, 'timestamp'> {
  return {
    type: 'job_cancelled',
    jobId,
    data: { reason },
  };
}

/**
 * Create retry started event
 */
export function createRetryStartedEvent(
  jobId: string,
  stage: PipelineStageId,
  attempt: number,
): Omit<PipelineEvent, 'timestamp'> {
  return {
    type: 'retry_started',
    jobId,
    stage,
    data: { attempt },
  };
}

/**
 * Create progress updated event
 */
export function createProgressUpdatedEvent(
  jobId: string,
  progress: number,
  stage: PipelineStageId,
): Omit<PipelineEvent, 'timestamp'> {
  return {
    type: 'progress_updated',
    jobId,
    stage,
    data: { progress },
  };
}

/**
 * Format event for logging
 */
export function formatEvent(event: PipelineEvent): string {
  const timestamp = event.timestamp.toISOString();
  const stage = event.stage ? ` [${event.stage}]` : '';
  const data = event.data ? ` ${JSON.stringify(event.data)}` : '';
  return `${timestamp} ${event.type}${stage} (${event.jobId})${data}`;
}
