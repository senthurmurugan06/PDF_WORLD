/**
 * Retry Manager
 *
 * Manages retry logic for failed jobs.
 */

import type {
  QueueJob,
  RetryConfiguration,
  RetryHistoryEntry,
} from './QueueTypes';
import { QueueRegistry } from './QueueRegistry';
import { DEFAULT_RETRY_CONFIGURATION } from './QueueTypes';

// ── Retry Manager ───────────────────────────────────────────────

export class RetryManager {
  private registry: QueueRegistry;
  private config: RetryConfiguration;

  constructor(registry: QueueRegistry, config?: Partial<RetryConfiguration>) {
    this.registry = registry;
    this.config = { ...DEFAULT_RETRY_CONFIGURATION, ...config };
  }

  /**
   * Check if job can be retried
   */
  async canRetry(jobId: string): Promise<boolean> {
    const job = await this.registry.getJob(jobId);
    if (!job) return false;

    // Check if job is in a retryable state
    if (!['failed', 'timed_out'].includes(job.status)) {
      return false;
    }

    // Check retry count
    if (job.retryCount >= job.maxRetries) {
      return false;
    }

    // Check retry conditions
    if (job.failureReason) {
      const condition = this.config.retryConditions.find(
        c => c.errorCode === job.failureReason,
      );

      if (condition && !condition.retryable) {
        return false;
      }
    }

    return true;
  }

  /**
   * Retry job
   */
  async retryJob(jobId: string): Promise<boolean> {
    const canRetry = await this.canRetry(jobId);
    if (!canRetry) return false;

    const job = await this.registry.getJob(jobId);
    if (!job) return false;

    // Calculate retry delay
    const delayMs = this.calculateDelay(job.retryCount);

    // Update job state
    const retryEntry: RetryHistoryEntry = {
      attempt: job.retryCount + 1,
      timestamp: new Date(),
      reason: job.failureReason ?? 'Retry requested',
      durationMs: 0,
    };

    await this.registry.updateJob(jobId, {
      status: 'retrying',
      retryCount: job.retryCount + 1,
      retryHistory: [...job.retryHistory, retryEntry],
      failureReason: null,
      queueName: 'retry',
    });

    // Move to retry queue
    await this.registry.moveJob(jobId, 'retry');

    // Schedule retry
    await this.scheduleRetry(jobId, delayMs);

    return true;
  }

  /**
   * Calculate retry delay with backoff
   */
  calculateDelay(attempt: number): number {
    const delay = this.config.retryDelayMs * Math.pow(this.config.backoffMultiplier, attempt);
    return Math.min(delay, this.config.maxRetryDelayMs);
  }

  /**
   * Get retry configuration
   */
  getConfiguration(): RetryConfiguration {
    return { ...this.config };
  }

  /**
   * Update retry configuration
   */
  updateConfiguration(config: Partial<RetryConfiguration>): void {
    this.config = { ...this.config, ...config };
  }

  /**
   * Get retry history for job
   */
  async getRetryHistory(jobId: string): Promise<readonly RetryHistoryEntry[]> {
    const job = await this.registry.getJob(jobId);
    return job?.retryHistory ?? [];
  }

  /**
   * Get retry count for job
   */
  async getRetryCount(jobId: string): Promise<number> {
    const job = await this.registry.getJob(jobId);
    return job?.retryCount ?? 0;
  }

  /**
   * Get max retries
   */
  getMaxRetries(): number {
    return this.config.maxRetries;
  }

  /**
   * Check if error is retryable
   */
  isRetryableError(errorCode: string): boolean {
    const condition = this.config.retryConditions.find(
      c => c.errorCode === errorCode,
    );

    if (condition) {
      return condition.retryable;
    }

    // Default: retryable
    return true;
  }

  /**
   * Get jobs needing retry
   */
  async getJobsNeedingRetry(): Promise<readonly QueueJob[]> {
    const retryJobs = await this.registry.getQueueJobs('retry');
    const readyJobs: QueueJob[] = [];

    for (const job of retryJobs) {
      if (job.scheduledTime && job.scheduledTime <= new Date()) {
        readyJobs.push(job);
      }
    }

    return readyJobs;
  }

  /**
   * Process retry queue
   */
  async processRetryQueue(): Promise<readonly QueueJob[]> {
    const readyJobs = await this.getJobsNeedingRetry();
    const processedJobs: QueueJob[] = [];

    for (const job of readyJobs) {
      // Move back to main queue
      await this.registry.moveJob(job.jobId, 'main');
      await this.registry.updateJob(job.jobId, {
        status: 'ready',
        queueName: 'main',
      });

      processedJobs.push(job);
    }

    return processedJobs;
  }

  /**
   * Get retry statistics
   */
  async getRetryStatistics(): Promise<{
    totalRetrying: number;
    averageRetryCount: number;
    maxRetryCount: number;
    retrySuccessRate: number;
  }> {
    const retryJobs = await this.registry.getQueueJobs('retry');
    const totalRetrying = retryJobs.length;

    let totalRetryCount = 0;
    let maxRetryCount = 0;

    for (const job of retryJobs) {
      totalRetryCount += job.retryCount;
      maxRetryCount = Math.max(maxRetryCount, job.retryCount);
    }

    const averageRetryCount = totalRetrying > 0 ? totalRetryCount / totalRetrying : 0;

    // Calculate success rate (would need historical data)
    const retrySuccessRate = 0;

    return {
      totalRetrying,
      averageRetryCount,
      maxRetryCount,
      retrySuccessRate,
    };
  }

  /**
   * Clear retry history
   */
  async clearRetryHistory(jobId: string): Promise<boolean> {
    const job = await this.registry.getJob(jobId);
    if (!job) return false;

    await this.registry.updateJob(jobId, {
      retryHistory: [],
      retryCount: 0,
    });

    return true;
  }

  private async scheduleRetry(jobId: string, delayMs: number): Promise<void> {
    const scheduledTime = new Date(Date.now() + delayMs);
    await this.registry.updateJob(jobId, {
      scheduledTime,
    });
  }
}

// ── Retry Utilities ─────────────────────────────────────────────

/**
 * Create retry manager
 */
export function createRetryManager(
  registry: QueueRegistry,
  config?: Partial<RetryConfiguration>,
): RetryManager {
  return new RetryManager(registry, config);
}

/**
 * Format retry delay
 */
export function formatRetryDelay(ms: number): string {
  if (ms < 1000) return `${ms}ms`;
  if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
  return `${Math.floor(ms / 60000)}m ${Math.floor((ms % 60000) / 1000)}s`;
}

/**
 * Get retry status color
 */
export function getRetryStatusColor(retryCount: number, maxRetries: number): string {
  const ratio = retryCount / maxRetries;
  if (ratio < 0.3) return 'green';
  if (ratio < 0.6) return 'yellow';
  return 'red';
}
