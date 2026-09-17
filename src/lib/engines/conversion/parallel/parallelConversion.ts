/**
 * Parallel Conversion - Support for concurrent conversions
 *
 * This module provides support for running multiple conversions
 * in parallel to improve throughput.
 *
 * Features:
 * - Configurable concurrency limit
 * - Job queue management
 * - Priority-based scheduling
 * - Progress tracking for all jobs
 * - Cancellation support
 */

/**
 * Conversion job
 */
export interface ParallelConversionJob {
  readonly id: string;
  readonly priority: number;
  readonly file: File;
  readonly inputFormat: string;
  readonly outputFormat: string;
  readonly options?: Record<string, unknown>;
  status: 'pending' | 'processing' | 'completed' | 'failed' | 'cancelled';
  progress: number;
  result?: ArrayBuffer;
  error?: string;
  readonly createdAt: Date;
  startedAt?: Date;
  completedAt?: Date;
}

/**
 * Parallel conversion configuration
 */
export interface ParallelConversionConfig {
  /**
   * Maximum concurrent conversions
   */
  readonly maxConcurrent: number;

  /**
   * Maximum queue size
   */
  readonly maxQueueSize: number;

  /**
   * Default job timeout in milliseconds
   */
  readonly defaultTimeout: number;

  /**
   * Enable priority scheduling
   */
  readonly enablePriority: boolean;
}

/**
 * Default configuration
 */
export const DEFAULT_PARALLEL_CONFIG: ParallelConversionConfig = {
  maxConcurrent: 3,
  maxQueueSize: 10,
  defaultTimeout: 300000, // 5 minutes
  enablePriority: true,
};

/**
 * Parallel conversion progress
 */
export interface ParallelConversionProgress {
  readonly totalJobs: number;
  readonly completedJobs: number;
  readonly failedJobs: number;
  readonly activeJobs: number;
  readonly queueSize: number;
  readonly overallProgress: number;
}

/**
 * Parallel Conversion Manager
 */
export class ParallelConversionManager {
  private jobs: Map<string, ParallelConversionJob> = new Map();
  private queue: string[] = [];
  private activeJobs: number = 0;
  private config: ParallelConversionConfig;
  private progressCallback?: (progress: ParallelConversionProgress) => void;

  constructor(config: Partial<ParallelConversionConfig> = {}) {
    this.config = {
      ...DEFAULT_PARALLEL_CONFIG,
      ...config,
    };
  }

  /**
   * Set progress callback
   */
  onProgress(callback: (progress: ParallelConversionProgress) => void): void {
    this.progressCallback = callback;
  }

  /**
   * Add conversion job
   */
  addJob(
    file: File,
    inputFormat: string,
    outputFormat: string,
    options?: {
      priority?: number;
      conversionOptions?: Record<string, unknown>;
    },
  ): string {
    if (this.queue.length >= this.config.maxQueueSize) {
      throw new Error('Queue is full');
    }

    const jobId = `parallel_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;

    const job: ParallelConversionJob = {
      id: jobId,
      priority: options?.priority ?? 0,
      file,
      inputFormat,
      outputFormat,
      options: options?.conversionOptions,
      status: 'pending',
      progress: 0,
      createdAt: new Date(),
    };

    this.jobs.set(jobId, job);

    // Add to queue
    if (this.config.enablePriority) {
      this.insertByPriority(jobId);
    } else {
      this.queue.push(jobId);
    }

    // Process queue
    this.processQueue();

    return jobId;
  }

  /**
   * Get job status
   */
  getJob(jobId: string): ParallelConversionJob | undefined {
    return this.jobs.get(jobId);
  }

  /**
   * Cancel job
   */
  cancelJob(jobId: string): boolean {
    const job = this.jobs.get(jobId);
    if (!job) return false;

    if (job.status === 'pending') {
      job.status = 'cancelled';
      this.queue = this.queue.filter((id) => id !== jobId);
      this.updateProgress();
      return true;
    }

    if (job.status === 'processing') {
      job.status = 'cancelled';
      this.activeJobs--;
      this.processQueue();
      this.updateProgress();
      return true;
    }

    return false;
  }

  /**
   * Cancel all jobs
   */
  cancelAll(): void {
    for (const [, job] of this.jobs) {
      if (job.status === 'pending' || job.status === 'processing') {
        job.status = 'cancelled';
      }
    }
    this.queue = [];
    this.activeJobs = 0;
    this.updateProgress();
  }

  /**
   * Get progress
   */
  getProgress(): ParallelConversionProgress {
    let completedJobs = 0;
    let failedJobs = 0;
    let totalProgress = 0;

    for (const job of this.jobs.values()) {
      if (job.status === 'completed') {
        completedJobs++;
        totalProgress += 100;
      } else if (job.status === 'failed') {
        failedJobs++;
      } else if (job.status === 'processing') {
        totalProgress += job.progress;
      }
    }

    const totalJobs = this.jobs.size;
    const overallProgress = totalJobs > 0 ? totalProgress / totalJobs : 0;

    return {
      totalJobs,
      completedJobs,
      failedJobs,
      activeJobs: this.activeJobs,
      queueSize: this.queue.length,
      overallProgress,
    };
  }

  /**
   * Get results
   */
  getResults(): Map<string, ArrayBuffer> {
    const results = new Map<string, ArrayBuffer>();

    for (const [jobId, job] of this.jobs) {
      if (job.status === 'completed' && job.result) {
        results.set(jobId, job.result);
      }
    }

    return results;
  }

  /**
   * Process queue
   */
  private processQueue(): void {
    while (
      this.activeJobs < this.config.maxConcurrent &&
      this.queue.length > 0
    ) {
      const jobId = this.queue.shift()!;
      const job = this.jobs.get(jobId);

      if (job && job.status === 'pending') {
        this.processJob(job);
      }
    }
  }

  /**
   * Process job
   */
  private async processJob(job: ParallelConversionJob): Promise<void> {
    job.status = 'processing';
    job.startedAt = new Date();
    this.activeJobs++;

    try {
      // Simulate conversion (replace with actual conversion logic)
      await this.performConversion(job);

      job.status = 'completed';
      job.progress = 100;
      job.completedAt = new Date();
    } catch (error) {
      job.status = 'failed';
      job.error = error instanceof Error ? error.message : 'Unknown error';
    } finally {
      this.activeJobs--;
      this.updateProgress();
      this.processQueue();
    }
  }

  /**
   * Perform conversion
   */
  private async performConversion(job: ParallelConversionJob): Promise<void> {
    // This is a placeholder - replace with actual conversion logic
    // For now, just simulate progress
    for (let i = 0; i <= 100; i += 10) {
      job.progress = i;
      this.updateProgress();
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  }

  /**
   * Insert job by priority
   */
  private insertByPriority(jobId: string): void {
    const job = this.jobs.get(jobId);
    if (!job) return;

    let insertIndex = this.queue.length;
    for (let i = 0; i < this.queue.length; i++) {
      const queuedJob = this.jobs.get(this.queue[i]);
      if (queuedJob && job.priority > queuedJob.priority) {
        insertIndex = i;
        break;
      }
    }

    this.queue.splice(insertIndex, 0, jobId);
  }

  /**
   * Update progress
   */
  private updateProgress(): void {
    if (this.progressCallback) {
      this.progressCallback(this.getProgress());
    }
  }
}

/**
 * Create parallel conversion manager
 */
export function createParallelConversionManager(
  config?: Partial<ParallelConversionConfig>,
): ParallelConversionManager {
  return new ParallelConversionManager(config);
}
