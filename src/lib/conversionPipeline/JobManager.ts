/**
 * Job Manager
 *
 * Manages conversion job lifecycle, storage, and retrieval.
 */

import type {
  ConversionJob,
  InputFile,
  OutputFormat,
  JobPriority,
  PipelineState,
  PipelineStageId,
  JobMetadata,
} from './PipelineTypes';

// ── Job Storage ─────────────────────────────────────────────────

export interface JobStorage {
  save(job: ConversionJob): Promise<void>;
  load(jobId: string): Promise<ConversionJob | null>;
  delete(jobId: string): Promise<void>;
  list(filters?: JobFilters): Promise<readonly ConversionJob[]>;
}

export interface JobFilters {
  readonly userId?: string;
  readonly status?: PipelineState;
  readonly priority?: JobPriority;
  readonly startDate?: Date;
  readonly endDate?: Date;
  readonly limit?: number;
  readonly offset?: number;
}

// ── In-Memory Job Storage ───────────────────────────────────────

export class InMemoryJobStorage implements JobStorage {
  private jobs: Map<string, ConversionJob> = new Map();

  async save(job: ConversionJob): Promise<void> {
    this.jobs.set(job.jobId, job);
  }

  async load(jobId: string): Promise<ConversionJob | null> {
    return this.jobs.get(jobId) ?? null;
  }

  async delete(jobId: string): Promise<void> {
    this.jobs.delete(jobId);
  }

  async list(filters?: JobFilters): Promise<readonly ConversionJob[]> {
    let jobs = Array.from(this.jobs.values());

    if (filters) {
      if (filters.userId) {
        jobs = jobs.filter(j => j.userId === filters.userId);
      }
      if (filters.status) {
        jobs = jobs.filter(j => j.status === filters.status);
      }
      if (filters.priority) {
        jobs = jobs.filter(j => j.priority === filters.priority);
      }
      if (filters.startDate) {
        jobs = jobs.filter(j => j.createdAt >= filters.startDate!);
      }
      if (filters.endDate) {
        jobs = jobs.filter(j => j.createdAt <= filters.endDate!);
      }
    }

    jobs.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

    if (filters?.offset) {
      jobs = jobs.slice(filters.offset);
    }
    if (filters?.limit) {
      jobs = jobs.slice(0, filters.limit);
    }

    return jobs;
  }
}

// ── Job Manager ─────────────────────────────────────────────────

export class JobManager {
  private storage: JobStorage;
  private readonly jobIdPrefix: string;

  constructor(storage?: JobStorage, jobIdPrefix: string = 'job') {
    this.storage = storage ?? new InMemoryJobStorage();
    this.jobIdPrefix = jobIdPrefix;
  }

  /**
   * Generate unique job ID
   */
  generateJobId(): string {
    const timestamp = Date.now().toString(36);
    const random = Math.random().toString(36).substring(2, 8);
    return `${this.jobIdPrefix}-${timestamp}-${random}`;
  }

  /**
   * Create a new conversion job
   */
  async createJob(params: {
    userId: string;
    sessionId: string;
    operation: ConversionJob['operation'];
    inputFile: InputFile;
    outputFormat: OutputFormat;
    priority?: JobPriority;
    timeout?: Partial<ConversionJob['timeout']>;
    metadata?: JobMetadata;
  }): Promise<ConversionJob> {
    const jobId = this.generateJobId();
    const now = new Date();

    const job: ConversionJob = {
      jobId,
      userId: params.userId,
      sessionId: params.sessionId,
      operation: params.operation,
      inputFile: params.inputFile,
      outputFormat: params.outputFormat,
      status: 'created',
      priority: params.priority ?? 'normal',
      createdAt: now,
      startedAt: null,
      completedAt: null,
      currentStage: 'upload',
      selectedEngine: null,
      assignedWorker: null,
      retryCount: 0,
      timeout: {
        stageTimeoutMs: params.timeout?.stageTimeoutMs ?? 60000,
        jobTimeoutMs: params.timeout?.jobTimeoutMs ?? 300000,
        workerTimeoutMs: params.timeout?.workerTimeoutMs ?? 30000,
        cancellationTimeoutMs: params.timeout?.cancellationTimeoutMs ?? 5000,
      },
      estimatedDuration: 0,
      progress: {
        currentStage: 'upload',
        overallProgress: 0,
        stageProgress: 0,
        estimatedRemainingMs: 0,
        workerStatus: 'idle',
        currentEngine: null,
      },
      warnings: [],
      errors: [],
      result: null,
      metadata: params.metadata ?? {},
    };

    await this.storage.save(job);
    return job;
  }

  /**
   * Get job by ID
   */
  async getJob(jobId: string): Promise<ConversionJob | null> {
    return this.storage.load(jobId);
  }

  /**
   * Update job
   */
  async updateJob(jobId: string, updates: Partial<ConversionJob>): Promise<ConversionJob | null> {
    const job = await this.storage.load(jobId);
    if (!job) return null;

    const updatedJob: ConversionJob = {
      ...job,
      ...updates,
      jobId: job.jobId, // Prevent ID change
    };

    await this.storage.save(updatedJob);
    return updatedJob;
  }

  /**
   * Delete job
   */
  async deleteJob(jobId: string): Promise<boolean> {
    const job = await this.storage.load(jobId);
    if (!job) return false;

    await this.storage.delete(jobId);
    return true;
  }

  /**
   * List jobs with filters
   */
  async listJobs(filters?: JobFilters): Promise<readonly ConversionJob[]> {
    return this.storage.list(filters);
  }

  /**
   * Get jobs for user
   */
  async getUserJobs(userId: string, limit?: number): Promise<readonly ConversionJob[]> {
    return this.storage.list({ userId, limit });
  }

  /**
   * Get active jobs
   */
  async getActiveJobs(): Promise<readonly ConversionJob[]> {
    const allJobs = await this.storage.list();
    return allJobs.filter(job => !this.isTerminal(job.status));
  }

  /**
   * Get queued jobs
   */
  async getQueuedJobs(): Promise<readonly ConversionJob[]> {
    return this.storage.list({ status: 'queued' });
  }

  /**
   * Update job status
   */
  async updateStatus(jobId: string, status: PipelineState): Promise<ConversionJob | null> {
    const job = await this.storage.load(jobId);
    if (!job) return null;

    const updates: { status: PipelineState; startedAt?: Date; completedAt?: Date } = { status };

    if (status === 'processing' && !job.startedAt) {
      updates.startedAt = new Date();
    }

    if (this.isTerminal(status)) {
      updates.completedAt = new Date();
    }

    return this.updateJob(jobId, updates);
  }

  /**
   * Update job stage
   */
  async updateStage(jobId: string, stage: PipelineStageId): Promise<ConversionJob | null> {
    return this.updateJob(jobId, { currentStage: stage });
  }

  /**
   * Add warning to job
   */
  async addWarning(jobId: string, warning: ConversionJob['warnings'][0]): Promise<ConversionJob | null> {
    const job = await this.storage.load(jobId);
    if (!job) return null;

    return this.updateJob(jobId, {
      warnings: [...job.warnings, warning],
    });
  }

  /**
   * Add error to job
   */
  async addError(jobId: string, error: ConversionJob['errors'][0]): Promise<ConversionJob | null> {
    const job = await this.storage.load(jobId);
    if (!job) return null;

    return this.updateJob(jobId, {
      errors: [...job.errors, error],
    });
  }

  /**
   * Increment retry count
   */
  async incrementRetry(jobId: string): Promise<ConversionJob | null> {
    const job = await this.storage.load(jobId);
    if (!job) return null;

    return this.updateJob(jobId, {
      retryCount: job.retryCount + 1,
    });
  }

  /**
   * Check if job can be retried
   */
  async canRetry(jobId: string): Promise<boolean> {
    const job = await this.storage.load(jobId);
    if (!job) return false;

    return (
      job.status === 'failed' &&
      job.retryCount < job.timeout.jobTimeoutMs / 1000 // Simple heuristic
    );
  }

  /**
   * Cancel job
   */
  async cancelJob(jobId: string): Promise<ConversionJob | null> {
    const job = await this.storage.load(jobId);
    if (!job) return null;

    if (job.status === 'completed' || job.status === 'cancelled') {
      return null;
    }

    return this.updateStatus(jobId, 'cancelled');
  }

  /**
   * Pause job
   */
  async pauseJob(jobId: string): Promise<ConversionJob | null> {
    const job = await this.storage.load(jobId);
    if (!job) return null;

    if (job.status !== 'processing' && job.status !== 'queued') {
      return null;
    }

    return this.updateStatus(jobId, 'paused');
  }

  /**
   * Resume job
   */
  async resumeJob(jobId: string): Promise<ConversionJob | null> {
    const job = await this.storage.load(jobId);
    if (!job) return null;

    if (job.status !== 'paused') {
      return null;
    }

    return this.updateStatus(jobId, 'queued');
  }

  private isTerminal(status: PipelineState): boolean {
    return ['completed', 'failed', 'cancelled', 'timeout'].includes(status);
  }
}

// ── Job Utilities ───────────────────────────────────────────────

/**
 * Create input file from File object
 */
export function createInputFile(file: File, storageKey: string): InputFile {
  const ext = file.name.split('.').pop() ?? '';
  return {
    fileName: file.name,
    fileSize: file.size,
    mimeType: file.type,
    fileExtension: ext,
    storageKey,
  };
}

/**
 * Get job duration
 */
export function getJobDuration(job: ConversionJob): number {
  if (!job.startedAt) return 0;
  const end = job.completedAt ?? new Date();
  return end.getTime() - job.startedAt.getTime();
}

/**
 * Get job progress percentage
 */
export function getJobProgress(job: ConversionJob): number {
  return job.progress.overallProgress;
}

/**
 * Check if job is active
 */
export function isJobActive(job: ConversionJob): boolean {
  return !['completed', 'failed', 'cancelled', 'timeout'].includes(job.status);
}

/**
 * Sort jobs by priority
 */
export function sortByPriority(jobs: readonly ConversionJob[]): readonly ConversionJob[] {
  const priorityOrder: Record<JobPriority, number> = {
    urgent: 0,
    high: 1,
    normal: 2,
    low: 3,
  };

  return [...jobs].sort(
    (a, b) => priorityOrder[a.priority] - priorityOrder[b.priority],
  );
}
