/**
 * Retry Policy
 *
 * Defines retry policies with configurable conditions and backoff strategies.
 */

import type {
  RetryPolicyConfig,
  FailureCategory,
  RetryCondition,
} from './RecoveryTypes';

// ── Retry Policy ────────────────────────────────────────────────

export class RetryPolicy {
  private config: RetryPolicyConfig;

  constructor(config?: Partial<RetryPolicyConfig>) {
    this.config = {
      maxRetries: config?.maxRetries ?? 3,
      backoffType: config?.backoffType ?? 'exponential',
      initialDelayMs: config?.initialDelayMs ?? 1000,
      maxDelayMs: config?.maxDelayMs ?? 30000,
      backoffMultiplier: config?.backoffMultiplier ?? 2,
      retryWindowMs: config?.retryWindowMs ?? 300000,
      retryConditions: config?.retryConditions ?? this.getDefaultConditions(),
    };
  }

  /**
   * Get default retry conditions
   */
  private getDefaultConditions(): ReadonlyArray<RetryCondition> {
    return [
      { category: 'worker_failure', shouldRetry: true, maxRetries: 3, delayMs: 1000 },
      { category: 'engine_failure', shouldRetry: true, maxRetries: 3, delayMs: 2000 },
      { category: 'storage_failure', shouldRetry: true, maxRetries: 2, delayMs: 1000 },
      { category: 'validation_failure', shouldRetry: true, maxRetries: 2, delayMs: 1500 },
      { category: 'similarity_failure', shouldRetry: true, maxRetries: 2, delayMs: 2000 },
      { category: 'timeout', shouldRetry: true, maxRetries: 2, delayMs: 3000 },
      { category: 'cancellation', shouldRetry: false, maxRetries: 0, delayMs: 0 },
      { category: 'network_failure', shouldRetry: true, maxRetries: 3, delayMs: 5000 },
      { category: 'corrupted_output', shouldRetry: true, maxRetries: 2, delayMs: 2000 },
      { category: 'unsupported_document', shouldRetry: false, maxRetries: 0, delayMs: 0 },
      { category: 'resource_exhaustion', shouldRetry: true, maxRetries: 1, delayMs: 5000 },
      { category: 'unexpected_exception', shouldRetry: true, maxRetries: 2, delayMs: 1000 },
    ];
  }

  /**
   * Check if should retry
   */
  shouldRetry(category: FailureCategory, retryCount: number, firstFailureTime?: number): boolean {
    // Check max retries
    if (retryCount >= this.config.maxRetries) {
      return false;
    }

    // Check category-specific max retries
    const condition = this.config.retryConditions.find(c => c.category === category);
    if (condition) {
      if (!condition.shouldRetry) {
        return false;
      }
      if (retryCount >= condition.maxRetries) {
        return false;
      }
    }

    // Check retry window
    if (firstFailureTime) {
      const elapsed = Date.now() - firstFailureTime;
      if (elapsed > this.config.retryWindowMs) {
        return false;
      }
    }

    return true;
  }

  /**
   * Calculate delay
   */
  calculateDelay(category: FailureCategory, retryCount: number): number {
    const condition = this.config.retryConditions.find(c => c.category === category);
    const baseDelay = condition?.delayMs ?? this.config.initialDelayMs;

    switch (this.config.backoffType) {
      case 'exponential':
        return Math.min(
          baseDelay * Math.pow(this.config.backoffMultiplier, retryCount),
          this.config.maxDelayMs
        );

      case 'linear':
        return Math.min(
          baseDelay * (retryCount + 1),
          this.config.maxDelayMs
        );

      case 'fixed':
        return baseDelay;

      case 'immediate':
        return 0;

      default:
        return baseDelay;
    }
  }

  /**
   * Get max retries for category
   */
  getMaxRetries(category: FailureCategory): number {
    const condition = this.config.retryConditions.find(c => c.category === category);
    return condition?.maxRetries ?? this.config.maxRetries;
  }

  /**
   * Get config
   */
  getConfig(): RetryPolicyConfig {
    return { ...this.config };
  }
}
