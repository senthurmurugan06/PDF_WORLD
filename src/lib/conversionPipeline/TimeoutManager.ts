/**
 * Timeout Manager
 *
 * Manages timeouts for pipeline stages, jobs, and workers.
 */

import type {
  PipelineStageId,
  TimeoutConfig,
} from './PipelineTypes';

// ── Timeout State ───────────────────────────────────────────────

export interface TimeoutState {
  readonly jobId: string;
  readonly stageId: PipelineStageId;
  readonly startedAt: Date;
  readonly timeoutMs: number;
  readonly timer: ReturnType<typeof setTimeout>;
}

// ── Timeout Manager ─────────────────────────────────────────────

export class TimeoutManager {
  private timeouts: Map<string, TimeoutState> = new Map();
  private jobTimeouts: Map<string, ReturnType<typeof setTimeout>> = new Map();
  private defaultTimeouts: TimeoutConfig;

  constructor(defaultTimeouts?: TimeoutConfig) {
    this.defaultTimeouts = defaultTimeouts ?? {
      stageTimeoutMs: 60000,
      jobTimeoutMs: 300000,
      workerTimeoutMs: 30000,
      cancellationTimeoutMs: 5000,
    };
  }

  /**
   * Start stage timeout
   */
  startStageTimeout(
    jobId: string,
    stageId: PipelineStageId,
    timeoutMs?: number,
    onTimeout?: () => void,
  ): void {
    const key = this.getKey(jobId, stageId);
    this.clearStageTimeout(jobId, stageId);

    const timeout = timeoutMs ?? this.getStageTimeout(stageId);
    const startTime = Date.now();

    const timer = setTimeout(() => {
      onTimeout?.();
      this.timeouts.delete(key);
    }, timeout);

    this.timeouts.set(key, {
      jobId,
      stageId,
      startedAt: new Date(startTime),
      timeoutMs: timeout,
      timer,
    });
  }

  /**
   * Clear stage timeout
   */
  clearStageTimeout(jobId: string, stageId: PipelineStageId): void {
    const key = this.getKey(jobId, stageId);
    const state = this.timeouts.get(key);

    if (state) {
      clearTimeout(state.timer);
      this.timeouts.delete(key);
    }
  }

  /**
   * Start job timeout
   */
  startJobTimeout(
    jobId: string,
    timeoutMs?: number,
    onTimeout?: () => void,
  ): void {
    this.clearJobTimeout(jobId);

    const timeout = timeoutMs ?? this.defaultTimeouts.jobTimeoutMs;

    const timer = setTimeout(() => {
      onTimeout?.();
      this.jobTimeouts.delete(jobId);
    }, timeout);

    this.jobTimeouts.set(jobId, timer);
  }

  /**
   * Clear job timeout
   */
  clearJobTimeout(jobId: string): void {
    const timer = this.jobTimeouts.get(jobId);
    if (timer) {
      clearTimeout(timer);
      this.jobTimeouts.delete(jobId);
    }
  }

  /**
   * Get remaining time for stage
   */
  getRemainingTime(jobId: string, stageId: PipelineStageId): number {
    const key = this.getKey(jobId, stageId);
    const state = this.timeouts.get(key);

    if (!state) return -1;

    const elapsed = Date.now() - state.startedAt.getTime();
    return Math.max(0, state.timeoutMs - elapsed);
  }

  /**
   * Get remaining time for job
   */
  getJobRemainingTime(jobId: string, timeoutMs?: number): number {
    const timer = this.jobTimeouts.get(jobId);
    if (!timer) return -1;

    // We need to track start time separately
    // For now, return the configured timeout
    return timeoutMs ?? this.defaultTimeouts.jobTimeoutMs;
  }

  /**
   * Check if stage has timed out
   */
  isStageTimedOut(jobId: string, stageId: PipelineStageId): boolean {
    return this.getRemainingTime(jobId, stageId) === 0;
  }

  /**
   * Get timeout state
   */
  getStageTimeoutState(jobId: string, stageId: PipelineStageId): TimeoutState | null {
    const key = this.getKey(jobId, stageId);
    return this.timeouts.get(key) ?? null;
  }

  /**
   * Get all active timeouts for job
   */
  getJobActiveTimeouts(jobId: string): readonly TimeoutState[] {
    const states: TimeoutState[] = [];
    for (const state of this.timeouts.values()) {
      if (state.jobId === jobId) {
        states.push(state);
      }
    }
    return states;
  }

  /**
   * Clear all timeouts for job
   */
  clearJobTimeouts(jobId: string): void {
    // Clear stage timeouts
    const keys = Array.from(this.timeouts.keys());
    for (const key of keys) {
      if (key.startsWith(jobId)) {
        const state = this.timeouts.get(key);
        if (state) {
          clearTimeout(state.timer);
          this.timeouts.delete(key);
        }
      }
    }

    // Clear job timeout
    this.clearJobTimeout(jobId);
  }

  /**
   * Get default stage timeout
   */
  getStageTimeout(stageId: PipelineStageId): number {
    const stageTimeouts: Partial<Record<PipelineStageId, number>> = {
      upload: 30000,
      validate_input: 10000,
      document_analysis: 60000,
      complexity_analysis: 30000,
      engine_selection: 10000,
      resource_reservation: 10000,
      worker_assignment: 30000,
      conversion: 120000,
      quality_validation: 30000,
      store_output: 30000,
      generate_download: 10000,
      cleanup: 10000,
      complete: 5000,
    };

    return stageTimeouts[stageId] ?? this.defaultTimeouts.stageTimeoutMs;
  }

  /**
   * Get cancellation timeout
   */
  getCancellationTimeout(): number {
    return this.defaultTimeouts.cancellationTimeoutMs;
  }

  /**
   * Get worker timeout
   */
  getWorkerTimeout(): number {
    return this.defaultTimeouts.workerTimeoutMs;
  }

  /**
   * Update default timeouts
   */
  updateDefaultTimeouts(timeouts: Partial<TimeoutConfig>): void {
    this.defaultTimeouts = {
      ...this.defaultTimeouts,
      ...timeouts,
    };
  }

  /**
   * Get all active timeouts count
   */
  getActiveTimeoutsCount(): number {
    return this.timeouts.size + this.jobTimeouts.size;
  }

  /**
   * Clear all timeouts
   */
  clearAll(): void {
    for (const state of this.timeouts.values()) {
      clearTimeout(state.timer);
    }
    this.timeouts.clear();

    for (const timer of this.jobTimeouts.values()) {
      clearTimeout(timer);
    }
    this.jobTimeouts.clear();
  }

  private getKey(jobId: string, stageId: PipelineStageId): string {
    return `${jobId}:${stageId}`;
  }
}

// ── Timeout Utilities ───────────────────────────────────────────

/**
 * Format timeout as human readable string
 */
export function formatTimeout(ms: number): string {
  if (ms < 1000) return `${ms}ms`;
  if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
  if (ms < 3600000) return `${Math.floor(ms / 60000)}m ${Math.floor((ms % 60000) / 1000)}s`;
  return `${Math.floor(ms / 3600000)}h ${Math.floor((ms % 3600000) / 60000)}m`;
}

/**
 * Create timeout error
 */
export function createTimeoutError(
  stageId: PipelineStageId,
  timeoutMs: number,
): import('./PipelineTypes').PipelineError {
  return {
    code: 'TIMEOUT',
    message: `Stage ${stageId} timed out after ${formatTimeout(timeoutMs)}`,
    stage: stageId,
    timestamp: new Date(),
    retryable: true,
    details: {
      timeoutMs,
      formattedTimeout: formatTimeout(timeoutMs),
    },
  };
}

/**
 * Check if timeout is exceeded
 */
export function isTimeoutExceeded(startedAt: Date, timeoutMs: number): boolean {
  return Date.now() - startedAt.getTime() > timeoutMs;
}
