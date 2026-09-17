/**
 * Recovery Events
 *
 * Event system for recovery lifecycle events.
 */

import type { RecoveryStrategy } from './RecoveryTypes';

// ── Recovery Event Types ────────────────────────────────────────

export const RecoveryEventType = {
  RETRY_STARTED: 'retry.started',
  RETRY_COMPLETED: 'retry.completed',
  RETRY_FAILED: 'retry.failed',
  FALLBACK_STARTED: 'fallback.started',
  FALLBACK_COMPLETED: 'fallback.completed',
  RECOVERY_SUCCEEDED: 'recovery.succeeded',
  RECOVERY_FAILED: 'recovery.failed',
  MANUAL_REVIEW_REQUIRED: 'recovery.manual_review_required',
} as const;

export type RecoveryEventType = typeof RecoveryEventType[keyof typeof RecoveryEventType];

export interface RecoveryEvent {
  readonly type: RecoveryEventType;
  readonly recoveryId: string;
  readonly jobId: string;
  readonly timestamp: Date;
  readonly data: Record<string, unknown>;
}

export type RecoveryEventHandler = (event: RecoveryEvent) => void;

// ── Recovery Event Publisher ────────────────────────────────────

export class RecoveryEventPublisher {
  private handlers: Map<RecoveryEventType, RecoveryEventHandler[]> = new Map();

  /**
   * Subscribe to recovery event
   */
  subscribe(type: RecoveryEventType, handler: RecoveryEventHandler): () => void {
    const handlers = this.handlers.get(type) ?? [];
    handlers.push(handler);
    this.handlers.set(type, handlers);

    return () => {
      const currentHandlers = this.handlers.get(type) ?? [];
      const index = currentHandlers.indexOf(handler);
      if (index > -1) {
        currentHandlers.splice(index, 1);
        this.handlers.set(type, currentHandlers);
      }
    };
  }

  /**
   * Unsubscribe from recovery event
   */
  unsubscribe(type: RecoveryEventType, handler: RecoveryEventHandler): void {
    const handlers = this.handlers.get(type) ?? [];
    const index = handlers.indexOf(handler);
    if (index > -1) {
      handlers.splice(index, 1);
      this.handlers.set(type, handlers);
    }
  }

  /**
   * Publish recovery event
   */
  publish(event: RecoveryEvent): void {
    const handlers = this.handlers.get(event.type) ?? [];
    for (const handler of handlers) {
      try {
        handler(event);
      } catch (error) {
        console.error(`Error in recovery event handler: ${error}`);
      }
    }
  }

  /**
   * Publish retry started event
   */
  publishRetryStarted(recoveryId: string, jobId: string, strategy: RecoveryStrategy): void {
    this.publish({
      type: RecoveryEventType.RETRY_STARTED,
      recoveryId,
      jobId,
      timestamp: new Date(),
      data: { strategy },
    });
  }

  /**
   * Publish retry completed event
   */
  publishRetryCompleted(recoveryId: string, jobId: string, success: boolean): void {
    this.publish({
      type: success ? RecoveryEventType.RETRY_COMPLETED : RecoveryEventType.RETRY_FAILED,
      recoveryId,
      jobId,
      timestamp: new Date(),
      data: { success },
    });
  }

  /**
   * Publish fallback started event
   */
  publishFallbackStarted(recoveryId: string, jobId: string, strategy: RecoveryStrategy): void {
    this.publish({
      type: RecoveryEventType.FALLBACK_STARTED,
      recoveryId,
      jobId,
      timestamp: new Date(),
      data: { strategy },
    });
  }

  /**
   * Publish fallback completed event
   */
  publishFallbackCompleted(recoveryId: string, jobId: string, success: boolean): void {
    this.publish({
      type: RecoveryEventType.FALLBACK_COMPLETED,
      recoveryId,
      jobId,
      timestamp: new Date(),
      data: { success },
    });
  }

  /**
   * Publish recovery succeeded event
   */
  publishRecoverySucceeded(recoveryId: string, jobId: string, strategy: RecoveryStrategy): void {
    this.publish({
      type: RecoveryEventType.RECOVERY_SUCCEEDED,
      recoveryId,
      jobId,
      timestamp: new Date(),
      data: { strategy },
    });
  }

  /**
   * Publish recovery failed event
   */
  publishRecoveryFailed(recoveryId: string, jobId: string, reason: string): void {
    this.publish({
      type: RecoveryEventType.RECOVERY_FAILED,
      recoveryId,
      jobId,
      timestamp: new Date(),
      data: { reason },
    });
  }

  /**
   * Publish manual review required event
   */
  publishManualReviewRequired(recoveryId: string, jobId: string, reason: string): void {
    this.publish({
      type: RecoveryEventType.MANUAL_REVIEW_REQUIRED,
      recoveryId,
      jobId,
      timestamp: new Date(),
      data: { reason },
    });
  }

  /**
   * Clear all handlers
   */
  clearAll(): void {
    this.handlers.clear();
  }
}
