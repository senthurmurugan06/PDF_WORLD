/**
 * Validation Events
 *
 * Event system for validation lifecycle events.
 */

import type { ValidationResult } from './ValidationTypes';

// ── Validation Event Types ──────────────────────────────────────

export const ValidationEventType = {
  STARTED: 'validation.started',
  COMPLETED: 'validation.completed',
  FAILED: 'validation.failed',
  WARNING: 'validation.warning',
  ERROR: 'validation.error',
  CANCELLED: 'validation.cancelled',
} as const;

export type ValidationEventType = typeof ValidationEventType[keyof typeof ValidationEventType];

export interface ValidationEvent {
  readonly type: ValidationEventType;
  readonly validationId: string;
  readonly fileId: string;
  readonly jobId?: string;
  readonly timestamp: Date;
  readonly data: Record<string, unknown>;
}

export type ValidationEventHandler = (event: ValidationEvent) => void;

// ── Validation Event Publisher ──────────────────────────────────

export class ValidationEventPublisher {
  private handlers: Map<ValidationEventType, ValidationEventHandler[]> = new Map();

  /**
   * Subscribe to validation event
   */
  subscribe(type: ValidationEventType, handler: ValidationEventHandler): () => void {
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
   * Unsubscribe from validation event
   */
  unsubscribe(type: ValidationEventType, handler: ValidationEventHandler): void {
    const handlers = this.handlers.get(type) ?? [];
    const index = handlers.indexOf(handler);
    if (index > -1) {
      handlers.splice(index, 1);
      this.handlers.set(type, handlers);
    }
  }

  /**
   * Publish validation event
   */
  publish(event: ValidationEvent): void {
    const handlers = this.handlers.get(event.type) ?? [];
    for (const handler of handlers) {
      try {
        handler(event);
      } catch (error) {
        console.error(`Error in validation event handler: ${error}`);
      }
    }
  }

  /**
   * Publish validation started event
   */
  publishStarted(validationId: string, fileId: string, jobId?: string): void {
    this.publish({
      type: ValidationEventType.STARTED,
      validationId,
      fileId,
      jobId,
      timestamp: new Date(),
      data: {},
    });
  }

  /**
   * Publish validation completed event
   */
  publishCompleted(result: ValidationResult): void {
    this.publish({
      type: ValidationEventType.COMPLETED,
      validationId: result.validationId,
      fileId: result.fileId,
      jobId: result.jobId ?? undefined,
      timestamp: new Date(),
      data: {
        status: result.status,
        overallScore: result.overallScore,
        qualityGrade: result.qualityGrade,
      },
    });
  }

  /**
   * Publish validation failed event
   */
  publishFailed(validationId: string, fileId: string, error: string, jobId?: string): void {
    this.publish({
      type: ValidationEventType.FAILED,
      validationId,
      fileId,
      jobId,
      timestamp: new Date(),
      data: { error },
    });
  }

  /**
   * Publish validation warning event
   */
  publishWarning(validationId: string, fileId: string, message: string, jobId?: string): void {
    this.publish({
      type: ValidationEventType.WARNING,
      validationId,
      fileId,
      jobId,
      timestamp: new Date(),
      data: { message },
    });
  }

  /**
   * Publish validation error event
   */
  publishError(validationId: string, fileId: string, error: string, jobId?: string): void {
    this.publish({
      type: ValidationEventType.ERROR,
      validationId,
      fileId,
      jobId,
      timestamp: new Date(),
      data: { error },
    });
  }

  /**
   * Publish validation cancelled event
   */
  publishCancelled(validationId: string, fileId: string, reason: string, jobId?: string): void {
    this.publish({
      type: ValidationEventType.CANCELLED,
      validationId,
      fileId,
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
