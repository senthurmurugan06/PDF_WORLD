/**
 * Execution Events
 *
 * Event system for execution operations.
 */

import type { ExecutionEvent, ExecutionEventType } from './ExecutionTypes';

// ── Event Emitter ───────────────────────────────────────────────

export type ExecutionEventListener = (event: ExecutionEvent) => void;

export class ExecutionEventEmitter {
  private listeners: Map<ExecutionEventType, Set<ExecutionEventListener>> = new Map();
  private allListeners: Set<ExecutionEventListener> = new Set();
  private eventHistory: ExecutionEvent[] = [];
  private maxHistorySize = 1000;

  /**
   * Subscribe to event type
   */
  on(type: ExecutionEventType, listener: ExecutionEventListener): () => void {
    if (!this.listeners.has(type)) {
      this.listeners.set(type, new Set());
    }
    this.listeners.get(type)!.add(listener);

    return () => {
      this.listeners.get(type)?.delete(listener);
    };
  }

  /**
   * Subscribe to all events
   */
  onAny(listener: ExecutionEventListener): () => void {
    this.allListeners.add(listener);

    return () => {
      this.allListeners.delete(listener);
    };
  }

  /**
   * Emit event
   */
  emit(event: ExecutionEvent): void {
    // Store in history
    this.eventHistory.push(event);
    if (this.eventHistory.length > this.maxHistorySize) {
      this.eventHistory.shift();
    }

    // Notify type-specific listeners
    const typeListeners = this.listeners.get(event.type);
    if (typeListeners) {
      for (const listener of typeListeners) {
        try {
          listener(event);
        } catch {
          // Error in listener
        }
      }
    }

    // Notify all-event listeners
    for (const listener of this.allListeners) {
      try {
        listener(event);
      } catch {
        // Error in listener
      }
    }
  }

  /**
   * Get event history
   */
  getHistory(type?: ExecutionEventType, limit: number = 100): readonly ExecutionEvent[] {
    let history = this.eventHistory;
    if (type) {
      history = history.filter(e => e.type === type);
    }
    return history.slice(-limit);
  }

  /**
   * Clear event history
   */
  clearHistory(): void {
    this.eventHistory = [];
  }

  /**
   * Get listener count
   */
  getListenerCount(type?: ExecutionEventType): number {
    if (type) {
      return this.listeners.get(type)?.size ?? 0;
    }
    let count = 0;
    for (const listeners of this.listeners.values()) {
      count += listeners.size;
    }
    return count + this.allListeners.size;
  }

  /**
   * Remove all listeners
   */
  removeAllListeners(): void {
    this.listeners.clear();
    this.allListeners.clear();
  }
}

// ── Event Factories ─────────────────────────────────────────────

/**
 * Create execution created event
 */
export function createExecutionCreatedEvent(
  executionId: string,
  jobId: string,
  data: Record<string, unknown> = {}
): ExecutionEvent {
  return {
    type: 'execution_created',
    executionId,
    jobId,
    timestamp: new Date(),
    data,
  };
}

/**
 * Create execution started event
 */
export function createExecutionStartedEvent(
  executionId: string,
  jobId: string,
  data: Record<string, unknown> = {}
): ExecutionEvent {
  return {
    type: 'execution_started',
    executionId,
    jobId,
    timestamp: new Date(),
    data,
  };
}

/**
 * Create worker allocated event
 */
export function createWorkerAllocatedEvent(
  executionId: string,
  jobId: string,
  workerId: string,
  data: Record<string, unknown> = {}
): ExecutionEvent {
  return {
    type: 'worker_allocated',
    executionId,
    jobId,
    timestamp: new Date(),
    data: { workerId, ...data },
  };
}

/**
 * Create worker released event
 */
export function createWorkerReleasedEvent(
  executionId: string,
  jobId: string,
  workerId: string,
  data: Record<string, unknown> = {}
): ExecutionEvent {
  return {
    type: 'worker_released',
    executionId,
    jobId,
    timestamp: new Date(),
    data: { workerId, ...data },
  };
}

/**
 * Create execution paused event
 */
export function createExecutionPausedEvent(
  executionId: string,
  jobId: string,
  data: Record<string, unknown> = {}
): ExecutionEvent {
  return {
    type: 'execution_paused',
    executionId,
    jobId,
    timestamp: new Date(),
    data,
  };
}

/**
 * Create execution resumed event
 */
export function createExecutionResumedEvent(
  executionId: string,
  jobId: string,
  data: Record<string, unknown> = {}
): ExecutionEvent {
  return {
    type: 'execution_resumed',
    executionId,
    jobId,
    timestamp: new Date(),
    data,
  };
}

/**
 * Create execution completed event
 */
export function createExecutionCompletedEvent(
  executionId: string,
  jobId: string,
  data: Record<string, unknown> = {}
): ExecutionEvent {
  return {
    type: 'execution_completed',
    executionId,
    jobId,
    timestamp: new Date(),
    data,
  };
}

/**
 * Create execution failed event
 */
export function createExecutionFailedEvent(
  executionId: string,
  jobId: string,
  error: string,
  data: Record<string, unknown> = {}
): ExecutionEvent {
  return {
    type: 'execution_failed',
    executionId,
    jobId,
    timestamp: new Date(),
    data: { error, ...data },
  };
}

/**
 * Create execution cancelled event
 */
export function createExecutionCancelledEvent(
  executionId: string,
  jobId: string,
  reason: string,
  data: Record<string, unknown> = {}
): ExecutionEvent {
  return {
    type: 'execution_cancelled',
    executionId,
    jobId,
    timestamp: new Date(),
    data: { reason, ...data },
  };
}

/**
 * Create execution retried event
 */
export function createExecutionRetriedEvent(
  executionId: string,
  jobId: string,
  retryCount: number,
  data: Record<string, unknown> = {}
): ExecutionEvent {
  return {
    type: 'execution_retried',
    executionId,
    jobId,
    timestamp: new Date(),
    data: { retryCount, ...data },
  };
}

/**
 * Create validation started event
 */
export function createValidationStartedEvent(
  executionId: string,
  jobId: string,
  data: Record<string, unknown> = {}
): ExecutionEvent {
  return {
    type: 'validation_started',
    executionId,
    jobId,
    timestamp: new Date(),
    data,
  };
}

/**
 * Create validation completed event
 */
export function createValidationCompletedEvent(
  executionId: string,
  jobId: string,
  success: boolean,
  data: Record<string, unknown> = {}
): ExecutionEvent {
  return {
    type: 'validation_completed',
    executionId,
    jobId,
    timestamp: new Date(),
    data: { success, ...data },
  };
}

/**
 * Create timeout occurred event
 */
export function createTimeoutOccurredEvent(
  executionId: string,
  jobId: string,
  timeoutType: string,
  data: Record<string, unknown> = {}
): ExecutionEvent {
  return {
    type: 'timeout_occurred',
    executionId,
    jobId,
    timestamp: new Date(),
    data: { timeoutType, ...data },
  };
}

/**
 * Create error occurred event
 */
export function createErrorOccurredEvent(
  executionId: string,
  jobId: string,
  error: string,
  data: Record<string, unknown> = {}
): ExecutionEvent {
  return {
    type: 'error_occurred',
    executionId,
    jobId,
    timestamp: new Date(),
    data: { error, ...data },
  };
}

/**
 * Format execution event
 */
export function formatExecutionEvent(event: ExecutionEvent): string {
  return `[${event.timestamp.toISOString()}] ${event.type}: ${event.executionId}`;
}
