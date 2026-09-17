/**
 * Retry Manager
 *
 * Manages retry operations with configurable policies.
 */

import type {
  FailureInfo,
  RecoveryPlan,
  RetryPolicyConfig,
  RecoveryStatus,
} from './RecoveryTypes';

// ── Retry Manager ───────────────────────────────────────────────

export class RetryManager {
  private config: RetryPolicyConfig;
  private activeRetries: Map<string, RetryState> = new Map();

  constructor(config?: Partial<RetryPolicyConfig>) {
    this.config = {
      maxRetries: config?.maxRetries ?? 3,
      backoffType: config?.backoffType ?? 'exponential',
      initialDelayMs: config?.initialDelayMs ?? 1000,
      maxDelayMs: config?.maxDelayMs ?? 30000,
      backoffMultiplier: config?.backoffMultiplier ?? 2,
      retryWindowMs: config?.retryWindowMs ?? 300000,
      retryConditions: config?.retryConditions ?? [],
    };
  }

  /**
   * Should retry
   */
  shouldRetry(failure: FailureInfo): boolean {
    const retryCount = (failure.metadata['retryCount'] as number) ?? 0;

    // Check max retries
    if (retryCount >= this.config.maxRetries) {
      return false;
    }

    // Check retry window
    const firstFailureTime = failure.metadata['firstFailureTime'] as number | undefined;
    if (firstFailureTime) {
      const elapsed = Date.now() - firstFailureTime;
      if (elapsed > this.config.retryWindowMs) {
        return false;
      }
    }

    // Check retry conditions
    if (this.config.retryConditions.length > 0) {
      const condition = this.config.retryConditions.find(c => c.category === failure.category);
      if (condition && !condition.shouldRetry) {
        return false;
      }
    }

    return true;
  }

  /**
   * Calculate retry delay
   */
  calculateDelay(retryCount: number): number {
    switch (this.config.backoffType) {
      case 'exponential':
        return Math.min(
          this.config.initialDelayMs * Math.pow(this.config.backoffMultiplier, retryCount),
          this.config.maxDelayMs
        );

      case 'linear':
        return Math.min(
          this.config.initialDelayMs * (retryCount + 1),
          this.config.maxDelayMs
        );

      case 'fixed':
        return this.config.initialDelayMs;

      case 'immediate':
        return 0;

      default:
        return this.config.initialDelayMs;
    }
  }

  /**
   * Start retry
   */
  startRetry(recoveryId: string, plan: RecoveryPlan): void {
    this.activeRetries.set(recoveryId, {
      recoveryId,
      plan,
      startTime: new Date(),
      status: 'executing',
    });
  }

  /**
   * Complete retry
   */
  completeRetry(recoveryId: string, success: boolean): void {
    const state = this.activeRetries.get(recoveryId);
    if (state) {
      state.status = success ? 'completed' : 'failed';
      state.endTime = new Date();
    }
    this.activeRetries.delete(recoveryId);
  }

  /**
   * Cancel retry
   */
  cancelRetry(recoveryId: string): void {
    const state = this.activeRetries.get(recoveryId);
    if (state) {
      state.status = 'cancelled';
      state.endTime = new Date();
    }
    this.activeRetries.delete(recoveryId);
  }

  /**
   * Get active retries
   */
  getActiveRetries(): readonly RetryState[] {
    return Array.from(this.activeRetries.values());
  }

  /**
   * Get retry count
   */
  getRetryCount(jobId: string): number {
    return Array.from(this.activeRetries.values())
      .filter(r => r.plan.jobId === jobId).length;
  }

  /**
   * Clear completed retries
   */
  clearCompletedRetries(): void {
    for (const [id, state] of this.activeRetries) {
      if (state.status === 'completed' || state.status === 'failed' || state.status === 'cancelled') {
        this.activeRetries.delete(id);
      }
    }
  }

  /**
   * Get config
   */
  getConfig(): RetryPolicyConfig {
    return { ...this.config };
  }
}

// ── Retry State ─────────────────────────────────────────────────

interface RetryState {
  readonly recoveryId: string;
  readonly plan: RecoveryPlan;
  readonly startTime: Date;
  endTime?: Date;
  status: RecoveryStatus;
}
