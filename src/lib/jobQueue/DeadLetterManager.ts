/**
 * Dead Letter Manager
 *
 * Manages dead letter queue operations.
 */

import type {
  QueueJob,
  QueueName,
  DeadLetterEntry,
} from './QueueTypes';
import { QueueRegistry } from './QueueRegistry';

// ── Dead Letter Manager ─────────────────────────────────────────

export class DeadLetterManager {
  private registry: QueueRegistry;
  private dlqEntries: Map<string, DeadLetterEntry> = new Map();

  constructor(registry: QueueRegistry) {
    this.registry = registry;
  }

  /**
   * Move job to dead letter queue
   */
  async moveToDeadLetter(
    jobId: string,
    reason: string,
    originalQueue: QueueName = 'main',
  ): Promise<boolean> {
    const job = await this.registry.getJob(jobId);
    if (!job) return false;

    const entry: DeadLetterEntry = {
      job: { ...job, queueName: 'dead_letter', status: 'dead_letter' },
      addedAt: new Date(),
      reason,
      originalQueue,
      canRetry: job.retryCount < job.maxRetries,
      canRestore: true,
    };

    this.dlqEntries.set(jobId, entry);

    // Move to dead letter queue
    await this.registry.moveJob(jobId, 'dead_letter');
    await this.registry.updateJob(jobId, {
      status: 'dead_letter',
      queueName: 'dead_letter',
      failureReason: reason,
    });

    return true;
  }

  /**
   * Retry job from DLQ
   */
  async retryFromDeadLetter(jobId: string): Promise<boolean> {
    const entry = this.dlqEntries.get(jobId);
    if (!entry || !entry.canRetry) return false;

    const job = await this.registry.getJob(jobId);
    if (!job) return false;

    // Reset job state
    await this.registry.updateJob(jobId, {
      status: 'ready',
      queueName: entry.originalQueue,
      retryCount: job.retryCount + 1,
      failureReason: null,
    });

    // Move back to original queue
    await this.registry.moveJob(jobId, entry.originalQueue);

    // Remove from DLQ
    this.dlqEntries.delete(jobId);

    return true;
  }

  /**
   * Restore job from DLQ
   */
  async restoreFromDeadLetter(jobId: string, targetQueue: QueueName = 'main'): Promise<boolean> {
    const entry = this.dlqEntries.get(jobId);
    if (!entry || !entry.canRestore) return false;

    // Reset job state
    await this.registry.updateJob(jobId, {
      status: 'ready',
      queueName: targetQueue,
      failureReason: null,
    });

    // Move to target queue
    await this.registry.moveJob(jobId, targetQueue);

    // Remove from DLQ
    this.dlqEntries.delete(jobId);

    return true;
  }

  /**
   * Delete job from DLQ
   */
  async deleteFromDeadLetter(jobId: string): Promise<boolean> {
    const deleted = await this.registry.deleteJob(jobId);
    if (deleted) {
      this.dlqEntries.delete(jobId);
    }
    return deleted;
  }

  /**
   * Get DLQ entry
   */
  async getDeadLetterEntry(jobId: string): Promise<DeadLetterEntry | null> {
    return this.dlqEntries.get(jobId) ?? null;
  }

  /**
   * Get all DLQ entries
   */
  async getDeadLetterEntries(): Promise<readonly DeadLetterEntry[]> {
    return Array.from(this.dlqEntries.values());
  }

  /**
   * Get DLQ jobs
   */
  async getDeadLetterJobs(): Promise<readonly QueueJob[]> {
    return this.registry.getQueueJobs('dead_letter');
  }

  /**
   * Get DLQ size
   */
  async getDeadLetterSize(): Promise<number> {
    return this.registry.getQueueLength('dead_letter');
  }

  /**
   * Check if job is in DLQ
   */
  async isInDeadLetter(jobId: string): Promise<boolean> {
    const queue = await this.registry.getJobQueue(jobId);
    return queue === 'dead_letter';
  }

  /**
   * Get DLQ statistics
   */
  async getDeadLetterStatistics(): Promise<{
    totalJobs: number;
    retryableJobs: number;
    restorableJobs: number;
    oldestJobAge: number | null;
    newestJobAge: number | null;
  }> {
    const entries = Array.from(this.dlqEntries.values());
    const totalJobs = entries.length;

    let retryableJobs = 0;
    let restorableJobs = 0;
    let oldestJobAge: number | null = null;
    let newestJobAge: number | null = null;

    const now = Date.now();

    for (const entry of entries) {
      if (entry.canRetry) retryableJobs++;
      if (entry.canRestore) restorableJobs++;

      const age = now - entry.addedAt.getTime();
      if (oldestJobAge === null || age > oldestJobAge) {
        oldestJobAge = age;
      }
      if (newestJobAge === null || age < newestJobAge) {
        newestJobAge = age;
      }
    }

    return {
      totalJobs,
      retryableJobs,
      restorableJobs,
      oldestJobAge,
      newestJobAge,
    };
  }

  /**
   * Purge DLQ
   */
  async purgeDeadLetter(): Promise<number> {
    const jobs = await this.registry.getQueueJobs('dead_letter');
    let purged = 0;

    for (const job of jobs) {
      await this.registry.deleteJob(job.jobId);
      this.dlqEntries.delete(job.jobId);
      purged++;
    }

    return purged;
  }

  /**
   * Get jobs by reason
   */
  async getJobsByReason(reason: string): Promise<readonly DeadLetterEntry[]> {
    return Array.from(this.dlqEntries.values()).filter(
      entry => entry.reason.includes(reason),
    );
  }

  /**
   * Get recent DLQ entries
   */
  async getRecentEntries(count: number = 10): Promise<readonly DeadLetterEntry[]> {
    const entries = Array.from(this.dlqEntries.values());
    entries.sort((a, b) => b.addedAt.getTime() - a.addedAt.getTime());
    return entries.slice(0, count);
  }
}

// ── DLQ Utilities ───────────────────────────────────────────────

/**
 * Create dead letter manager
 */
export function createDeadLetterManager(registry: QueueRegistry): DeadLetterManager {
  return new DeadLetterManager(registry);
}

/**
 * Get DLQ status color
 */
export function getDLQStatusColor(canRetry: boolean, canRestore: boolean): string {
  if (canRetry) return 'yellow';
  if (canRestore) return 'blue';
  return 'red';
}

/**
 * Format DLQ entry for display
 */
export function formatDLQEntry(entry: DeadLetterEntry): string {
  return [
    `Job: ${entry.job.jobId}`,
    `Reason: ${entry.reason}`,
    `Added: ${entry.addedAt.toISOString()}`,
    `Can Retry: ${entry.canRetry}`,
    `Can Restore: ${entry.canRestore}`,
  ].join('\n');
}
