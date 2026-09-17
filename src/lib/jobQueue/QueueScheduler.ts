/**
 * Queue Scheduler
 *
 * Manages job scheduling, delayed jobs, and time-based dispatch.
 */

import type {
  QueueJob,
  QueueName,
} from './QueueTypes';
import { QueueRegistry } from './QueueRegistry';
import { compareJobPriority } from './QueueTypes';

// ── Schedule Entry ──────────────────────────────────────────────

export interface ScheduleEntry {
  readonly jobId: string;
  readonly scheduledTime: Date;
  readonly queueName: QueueName;
  readonly recurring: boolean;
  readonly intervalMs?: number;
}

// ── Queue Scheduler ─────────────────────────────────────────────

export class QueueScheduler {
  private registry: QueueRegistry;
  private scheduledJobs: Map<string, ScheduleEntry> = new Map();
  private delayedJobs: Map<string, { jobId: string; delayMs: number; queueName: QueueName; createdAt: Date }> = new Map();
  private schedulerInterval: ReturnType<typeof setInterval> | null = null;

  constructor(registry: QueueRegistry) {
    this.registry = registry;
  }

  /**
   * Start scheduler
   */
  start(intervalMs: number = 1000): void {
    if (this.schedulerInterval) return;

    this.schedulerInterval = setInterval(
      () => this.processSchedule(),
      intervalMs,
    );
  }

  /**
   * Stop scheduler
   */
  stop(): void {
    if (this.schedulerInterval) {
      clearInterval(this.schedulerInterval);
      this.schedulerInterval = null;
    }
  }

  /**
   * Schedule job for specific time
   */
  async scheduleJob(jobId: string, scheduledTime: Date): Promise<boolean> {
    const job = await this.registry.getJob(jobId);
    if (!job) return false;

    const entry: ScheduleEntry = {
      jobId,
      scheduledTime,
      queueName: job.queueName,
      recurring: false,
    };

    this.scheduledJobs.set(jobId, entry);

    // Move job to scheduled queue
    await this.registry.moveJob(jobId, 'scheduled');

    return true;
  }

  /**
   * Delay job by specified time
   */
  async delayJob(jobId: string, delayMs: number): Promise<boolean> {
    const job = await this.registry.getJob(jobId);
    if (!job) return false;

    const entry = {
      jobId,
      delayMs,
      queueName: job.queueName,
      createdAt: new Date(),
    };

    this.delayedJobs.set(jobId, entry);

    // Move job to delayed queue
    await this.registry.moveJob(jobId, 'delayed');

    return true;
  }

  /**
   * Schedule recurring job (future-ready)
   */
  async scheduleRecurring(jobId: string, intervalMs: number): Promise<boolean> {
    const job = await this.registry.getJob(jobId);
    if (!job) return false;

    const entry: ScheduleEntry = {
      jobId,
      scheduledTime: new Date(Date.now() + intervalMs),
      queueName: job.queueName,
      recurring: true,
      intervalMs,
    };

    this.scheduledJobs.set(jobId, entry);

    // Move job to scheduled queue
    await this.registry.moveJob(jobId, 'scheduled');

    return true;
  }

  /**
   * Cancel scheduled job
   */
  async cancelSchedule(jobId: string): Promise<boolean> {
    const removed = this.scheduledJobs.delete(jobId);
    const removedDelayed = this.delayedJobs.delete(jobId);
    return removed || removedDelayed;
  }

  /**
   * Get scheduled jobs
   */
  getScheduledJobs(): readonly ScheduleEntry[] {
    return Array.from(this.scheduledJobs.values());
  }

  /**
   * Get delayed jobs
   */
  getDelayedJobs(): readonly { jobId: string; delayMs: number; queueName: QueueName; createdAt: Date }[] {
    return Array.from(this.delayedJobs.values());
  }

  /**
   * Get next scheduled job
   */
  getNextScheduledJob(): ScheduleEntry | null {
    const entries = Array.from(this.scheduledJobs.values());
    if (entries.length === 0) return null;

    entries.sort((a, b) => a.scheduledTime.getTime() - b.scheduledTime.getTime());
    return entries[0];
  }

  /**
   * Get jobs ready for dispatch
   */
  async getReadyJobs(): Promise<readonly QueueJob[]> {
    const readyJobs: QueueJob[] = [];
    const now = new Date();

    // Check scheduled jobs
    for (const [jobId, entry] of this.scheduledJobs) {
      if (entry.scheduledTime <= now) {
        const job = await this.registry.getJob(jobId);
        if (job) {
          readyJobs.push(job);
        }
      }
    }

    // Check delayed jobs
    for (const [jobId, entry] of this.delayedJobs) {
      const elapsed = now.getTime() - entry.createdAt.getTime();
      if (elapsed >= entry.delayMs) {
        const job = await this.registry.getJob(jobId);
        if (job) {
          readyJobs.push(job);
        }
      }
    }

    // Sort by priority
    readyJobs.sort(compareJobPriority);

    return readyJobs;
  }

  /**
   * Process scheduled jobs
   */
  async processSchedule(): Promise<readonly QueueJob[]> {
    const readyJobs = await this.getReadyJobs();
    const processedJobs: QueueJob[] = [];

    for (const job of readyJobs) {
      // Move to ready queue
      await this.registry.moveJob(job.jobId, 'main');
      await this.registry.updateJob(job.jobId, {
        status: 'ready',
        queueName: 'main',
      });

      // Remove from schedule
      this.scheduledJobs.delete(job.jobId);
      this.delayedJobs.delete(job.jobId);

      processedJobs.push(job);
    }

    return processedJobs;
  }

  /**
   * Get schedule statistics
   */
  getScheduleStatistics(): {
    scheduledCount: number;
    delayedCount: number;
    nextScheduledTime: Date | null;
    oldestDelayedAge: number | null;
  } {
    const scheduledCount = this.scheduledJobs.size;
    const delayedCount = this.delayedJobs.size;

    let nextScheduledTime: Date | null = null;
    let oldestDelayedAge: number | null = null;

    const entries = Array.from(this.scheduledJobs.values());
    if (entries.length > 0) {
      entries.sort((a, b) => a.scheduledTime.getTime() - b.scheduledTime.getTime());
      nextScheduledTime = entries[0].scheduledTime;
    }

    const delayedEntries = Array.from(this.delayedJobs.values());
    if (delayedEntries.length > 0) {
      const oldest = delayedEntries.reduce((oldest, entry) =>
        entry.createdAt.getTime() < oldest.createdAt.getTime() ? entry : oldest,
      );
      oldestDelayedAge = Date.now() - oldest.createdAt.getTime();
    }

    return {
      scheduledCount,
      delayedCount,
      nextScheduledTime,
      oldestDelayedAge,
    };
  }

  /**
   * Clear schedule
   */
  clearSchedule(): void {
    this.scheduledJobs.clear();
    this.delayedJobs.clear();
  }
}

// ── Scheduler Utilities ─────────────────────────────────────────

/**
 * Create scheduler
 */
export function createScheduler(registry: QueueRegistry): QueueScheduler {
  return new QueueScheduler(registry);
}

/**
 * Calculate delay with backoff
 */
export function calculateBackoff(
  attempt: number,
  baseDelayMs: number,
  backoffMultiplier: number,
  maxDelayMs: number,
): number {
  const delay = baseDelayMs * Math.pow(backoffMultiplier, attempt);
  return Math.min(delay, maxDelayMs);
}

/**
 * Format schedule time
 */
export function formatScheduleTime(date: Date): string {
  return date.toISOString();
}

/**
 * Parse schedule time
 */
export function parseScheduleTime(timeStr: string): Date | null {
  const date = new Date(timeStr);
  return isNaN(date.getTime()) ? null : date;
}
