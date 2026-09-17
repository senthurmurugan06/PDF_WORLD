/**
 * Retry Coordinator
 *
 * Manages retry logic including backoff strategies and retry history.
 */

import type { RetryEntry, RetryStrategy, ExecutionFailureType } from './ExecutionTypes';

// ── Retry Coordinator ───────────────────────────────────────────

export class RetryCoordinator {
  private retryHistory: Map<string, RetryEntry[]> = new Map();
  private retryTimers: Map<string, ReturnType<typeof setTimeout>> = new Map();
  private config: {
    maxRetries: number;
    backoffMs: number;
    maxBackoffMs: number;
  };

  constructor(config?: Partial<{ maxRetries: number; backoffMs: number; maxBackoffMs: number }>) {
    this.config = {
      maxRetries: config?.maxRetries ?? 3,
      backoffMs: config?.backoffMs ?? 1000,
      maxBackoffMs: config?.maxBackoffMs ?? 30000,
    };
  }

  /**
   * Check if can retry
   */
  canRetry(_executionId: string, currentRetryCount: number): boolean {
    return currentRetryCount < this.config.maxRetries;
  }

  /**
   * Calculate retry delay
   */
  calculateRetryDelay(retryCount: number): number {
    const delay = this.config.backoffMs * Math.pow(2, retryCount);
    return Math.min(delay, this.config.maxBackoffMs);
  }

  /**
   * Determine retry strategy
   */
  determineRetryStrategy(
    failureType: ExecutionFailureType,
    retryCount: number,
    _workerId: string | null
  ): RetryStrategy {
    switch (failureType) {
      case 'worker_crash':
        return 'retry_different_worker';
      case 'engine_failure':
        return retryCount === 0 ? 'retry_same_engine' : 'retry_different_engine';
      case 'storage_failure':
        return 'retry_same_worker';
      case 'validation_failure':
        return 'retry_different_engine';
      case 'timeout':
        return 'retry_different_worker';
      case 'network_failure':
        return 'retry_same_worker';
      case 'unexpected_exception':
        return retryCount === 0 ? 'retry_same_worker' : 'retry_different_worker';
      default:
        return 'retry_same_worker';
    }
  }

  /**
   * Record retry
   */
  recordRetry(
    executionId: string,
    retryCount: number,
    strategy: RetryStrategy,
    reason: string,
    workerId: string | null,
    engineId: string | null
  ): RetryEntry {
    const entry: RetryEntry = {
      retryCount,
      strategy,
      reason,
      timestamp: new Date(),
      workerId,
      engineId,
    };

    const history = this.retryHistory.get(executionId) ?? [];
    history.push(entry);
    this.retryHistory.set(executionId, history);

    return entry;
  }

  /**
   * Get retry history
   */
  getRetryHistory(executionId: string): readonly RetryEntry[] {
    return this.retryHistory.get(executionId) ?? [];
  }

  /**
   * Get last retry
   */
  getLastRetry(executionId: string): RetryEntry | null {
    const history = this.retryHistory.get(executionId);
    if (!history || history.length === 0) return null;
    return history[history.length - 1];
  }

  /**
   * Schedule retry
   */
  scheduleRetry(executionId: string, delayMs: number, callback: () => void): void {
    // Clear existing timer
    this.cancelRetry(executionId);

    const timer = setTimeout(() => {
      this.retryTimers.delete(executionId);
      callback();
    }, delayMs);

    this.retryTimers.set(executionId, timer);
  }

  /**
   * Cancel retry
   */
  cancelRetry(executionId: string): boolean {
    const timer = this.retryTimers.get(executionId);
    if (!timer) return false;

    clearTimeout(timer);
    this.retryTimers.delete(executionId);
    return true;
  }

  /**
   * Clear retry history
   */
  clearRetryHistory(executionId: string): void {
    this.retryHistory.delete(executionId);
  }

  /**
   * Clear all retries
   */
  clearAllRetries(): void {
    this.retryHistory.clear();
    for (const timer of this.retryTimers.values()) {
      clearTimeout(timer);
    }
    this.retryTimers.clear();
  }

  /**
   * Get retry statistics
   */
  getRetryStatistics(): {
    totalRetries: number;
    retriesByStrategy: Record<RetryStrategy, number>;
    averageRetriesPerExecution: number;
  } {
    let totalRetries = 0;
    const retriesByStrategy: Record<RetryStrategy, number> = {
      retry_different_worker: 0,
      retry_different_engine: 0,
      retry_same_worker: 0,
      retry_same_engine: 0,
    };

    for (const history of this.retryHistory.values()) {
      totalRetries += history.length;
      for (const entry of history) {
        retriesByStrategy[entry.strategy]++;
      }
    }

    const executionCount = this.retryHistory.size;
    const averageRetriesPerExecution = executionCount > 0 ? totalRetries / executionCount : 0;

    return {
      totalRetries,
      retriesByStrategy,
      averageRetriesPerExecution,
    };
  }

  /**
   * Format retry entry
   */
  formatRetryEntry(entry: RetryEntry): string {
    return [
      `Retry #${entry.retryCount}`,
      `Strategy: ${entry.strategy}`,
      `Reason: ${entry.reason}`,
      `Worker: ${entry.workerId ?? 'N/A'}`,
      `Engine: ${entry.engineId ?? 'N/A'}`,
      `Time: ${entry.timestamp.toISOString()}`,
    ].join('\n');
  }
}
