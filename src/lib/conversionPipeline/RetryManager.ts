/**
 * Retry Manager
 *
 * Manages retry logic for failed pipeline stages.
 */

import type {
  ConversionJob,
  PipelineStageId,
  RetryPolicy,
  PipelineError,
} from './PipelineTypes';

// ── Retry State ─────────────────────────────────────────────────

export interface RetryState {
  readonly jobId: string;
  readonly stageId: PipelineStageId;
  readonly attempt: number;
  readonly lastAttemptAt: Date;
  readonly nextRetryAt: Date;
  readonly errors: readonly PipelineError[];
}

// ── Retry Manager ───────────────────────────────────────────────

export class RetryManager {
  private retryStates: Map<string, RetryState> = new Map();
  private retryPolicy: RetryPolicy;

  constructor(retryPolicy?: RetryPolicy) {
    this.retryPolicy = retryPolicy ?? {
      maxRetries: 3,
      retryDelayMs: 1000,
      backoffMultiplier: 2,
      retryConditions: [],
    };
  }

  /**
   * Check if a failed stage can be retried
   */
  canRetry(job: ConversionJob, stageId: PipelineStageId, error?: PipelineError): boolean {
    if (job.retryCount >= this.retryPolicy.maxRetries) {
      return false;
    }

    if (error && !this.isRetryable(error)) {
      return false;
    }

    const state = this.getState(job.jobId, stageId);
    if (state && state.attempt >= this.retryPolicy.maxRetries) {
      return false;
    }

    return true;
  }

  /**
   * Get retry delay for next attempt
   */
  getRetryDelay(jobId: string, stageId: PipelineStageId): number {
    const state = this.getState(jobId, stageId);
    const attempt = state?.attempt ?? 0;

    return this.calculateDelay(attempt + 1);
  }

  /**
   * Calculate delay with exponential backoff
   */
  calculateDelay(attempt: number): number {
    const baseDelay = this.retryPolicy.retryDelayMs;
    const multiplier = this.retryPolicy.backoffMultiplier;
    const jitter = Math.random() * 1000; // Add jitter to prevent thundering herd

    return Math.min(
      baseDelay * Math.pow(multiplier, attempt - 1) + jitter,
      30000, // Max 30 seconds
    );
  }

  /**
   * Record retry attempt
   */
  recordAttempt(jobId: string, stageId: PipelineStageId, error?: PipelineError): RetryState {
    const existing = this.getState(jobId, stageId);
    const attempt = (existing?.attempt ?? 0) + 1;
    const now = new Date();

    const state: RetryState = {
      jobId,
      stageId,
      attempt,
      lastAttemptAt: now,
      nextRetryAt: new Date(now.getTime() + this.calculateDelay(attempt)),
      errors: error
        ? [...(existing?.errors ?? []), error]
        : existing?.errors ?? [],
    };

    const key = this.getKey(jobId, stageId);
    this.retryStates.set(key, state);

    return state;
  }

  /**
   * Get retry state
   */
  getState(jobId: string, stageId: PipelineStageId): RetryState | null {
    const key = this.getKey(jobId, stageId);
    return this.retryStates.get(key) ?? null;
  }

  /**
   * Check if retry is due
   */
  isRetryDue(jobId: string, stageId: PipelineStageId): boolean {
    const state = this.getState(jobId, stageId);
    if (!state) return false;

    return Date.now() >= state.nextRetryAt.getTime();
  }

  /**
   * Check if error is retryable
   */
  isRetryable(error: PipelineError): boolean {
    if (!error.retryable) {
      return false;
    }

    const condition = this.retryPolicy.retryConditions.find(
      c => c.errorCode === error.code,
    );

    if (condition) {
      return condition.retryable;
    }

    return error.retryable;
  }

  /**
   * Get remaining retries
   */
  getRemainingRetries(jobId: string, stageId: PipelineStageId): number {
    const state = this.getState(jobId, stageId);
    const usedAttempts = state?.attempt ?? 0;
    return Math.max(0, this.retryPolicy.maxRetries - usedAttempts);
  }

  /**
   * Reset retry state for a stage
   */
  reset(jobId: string, stageId: PipelineStageId): void {
    const key = this.getKey(jobId, stageId);
    this.retryStates.delete(key);
  }

  /**
   * Reset all retries for a job
   */
  resetJob(jobId: string): void {
    const keys = Array.from(this.retryStates.keys());
    for (const key of keys) {
      if (key.startsWith(jobId)) {
        this.retryStates.delete(key);
      }
    }
  }

  /**
   * Get all retry states for a job
   */
  getJobRetries(jobId: string): readonly RetryState[] {
    const states: RetryState[] = [];
    for (const [key, state] of this.retryStates) {
      if (key.startsWith(jobId)) {
        states.push(state);
      }
    }
    return states;
  }

  /**
   * Should retry now
   */
  shouldRetryNow(jobId: string, stageId: PipelineStageId, error?: PipelineError): boolean {
    const job = { retryCount: this.getState(jobId, stageId)?.attempt ?? 0 } as ConversionJob;

    if (!this.canRetry(job, stageId, error)) {
      return false;
    }

    return this.isRetryDue(jobId, stageId);
  }

  /**
   * Get retry strategy for error
   */
  getRetryStrategy(
    error: PipelineError,
    attempt: number,
  ): {
    retryable: boolean;
    delayMs: number;
    maxAttempts: number;
    reason: string;
  } {
    const retryable = this.isRetryable(error);
    const delayMs = this.calculateDelay(attempt + 1);
    const condition = this.retryPolicy.retryConditions.find(
      c => c.errorCode === error.code,
    );
    const maxAttempts = condition?.maxRetries ?? this.retryPolicy.maxRetries;

    return {
      retryable,
      delayMs,
      maxAttempts,
      reason: retryable
        ? `Error ${error.code} is retryable (attempt ${attempt + 1}/${maxAttempts})`
        : `Error ${error.code} is not retryable`,
    };
  }

  /**
   * Clear all retry states
   */
  clear(): void {
    this.retryStates.clear();
  }

  private getKey(jobId: string, stageId: PipelineStageId): string {
    return `${jobId}:${stageId}`;
  }
}

// ── Retry Utilities ─────────────────────────────────────────────

/**
 * Create retry error
 */
export function createRetryError(
  stageId: PipelineStageId,
  attempt: number,
  originalError?: Error,
): PipelineError {
  return {
    code: 'RETRY_FAILED',
    message: `Retry attempt ${attempt} failed for stage ${stageId}: ${originalError?.message ?? 'Unknown error'}`,
    stage: stageId,
    timestamp: new Date(),
    retryable: false,
    details: {
      attempt,
      originalError: originalError?.message,
    },
  };
}

/**
 * Get retry summary
 */
export function getRetrySummary(retryStates: readonly RetryState[]): {
  totalRetries: number;
  successfulRetries: number;
  failedRetries: number;
  stagesRetried: readonly PipelineStageId[];
} {
  const stagesRetried = new Set<PipelineStageId>();
  let successfulRetries = 0;

  for (const state of retryStates) {
    stagesRetried.add(state.stageId);
    if (state.attempt > 0) {
      successfulRetries++;
    }
  }

  return {
    totalRetries: retryStates.length,
    successfulRetries,
    failedRetries: retryStates.length - successfulRetries,
    stagesRetried: Array.from(stagesRetried),
  };
}

/**
 * Format retry delay
 */
export function formatRetryDelay(ms: number): string {
  if (ms < 1000) return `${ms}ms`;
  if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
  return `${Math.floor(ms / 60000)}m ${Math.floor((ms % 60000) / 1000)}s`;
}
