/**
 * Queue Registry
 *
 * Manages queue registration, storage, and retrieval.
 */

import type {
  QueueJob,
  QueueName,
  QueueConfiguration,
  QueueState,
  JobState,
  JobPriority,
  QueueInfo,
} from './QueueTypes';
import { DEFAULT_QUEUE_CONFIGURATIONS, compareJobPriority } from './QueueTypes';

// ── Queue Storage ───────────────────────────────────────────────

export interface QueueStorage {
  save(queueName: QueueName, job: QueueJob): Promise<void>;
  load(queueName: QueueName, jobId: string): Promise<QueueJob | null>;
  delete(queueName: QueueName, jobId: string): Promise<void>;
  list(queueName: QueueName, filters?: JobFilters): Promise<readonly QueueJob[]>;
}

export interface JobFilters {
  readonly userId?: string;
  readonly status?: JobState;
  readonly priority?: JobPriority;
  readonly operation?: string;
  readonly startDate?: Date;
  readonly endDate?: Date;
  readonly limit?: number;
  readonly offset?: number;
}

// ── In-Memory Queue Storage ─────────────────────────────────────

export class InMemoryQueueStorage implements QueueStorage {
  private queues: Map<QueueName, Map<string, QueueJob>> = new Map();

  constructor() {
    // Initialize all queues
    const queueNames: QueueName[] = ['main', 'priority', 'retry', 'delayed', 'scheduled', 'dead_letter', 'cancelled', 'completed'];
    for (const name of queueNames) {
      this.queues.set(name, new Map());
    }
  }

  async save(queueName: QueueName, job: QueueJob): Promise<void> {
    if (!this.queues.has(queueName)) {
      this.queues.set(queueName, new Map());
    }
    this.queues.get(queueName)!.set(job.jobId, job);
  }

  async load(queueName: QueueName, jobId: string): Promise<QueueJob | null> {
    return this.queues.get(queueName)?.get(jobId) ?? null;
  }

  async delete(queueName: QueueName, jobId: string): Promise<void> {
    this.queues.get(queueName)?.delete(jobId);
  }

  async list(queueName: QueueName, filters?: JobFilters): Promise<readonly QueueJob[]> {
    const queue = this.queues.get(queueName);
    if (!queue) return [];

    let jobs = Array.from(queue.values());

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
      if (filters.operation) {
        jobs = jobs.filter(j => j.operation === filters.operation);
      }
      if (filters.startDate) {
        jobs = jobs.filter(j => j.createdAt >= filters.startDate!);
      }
      if (filters.endDate) {
        jobs = jobs.filter(j => j.createdAt <= filters.endDate!);
      }
    }

    jobs.sort(compareJobPriority);

    if (filters?.offset) {
      jobs = jobs.slice(filters.offset);
    }
    if (filters?.limit) {
      jobs = jobs.slice(0, filters.limit);
    }

    return jobs;
  }
}

// ── Queue Registry ──────────────────────────────────────────────

export class QueueRegistry {
  private storage: QueueStorage;
  private configurations: Map<QueueName, QueueConfiguration> = new Map();
  private queueStates: Map<QueueName, QueueState> = new Map();
  private jobIndex: Map<string, { queueName: QueueName; job: QueueJob }> = new Map();

  constructor(storage?: QueueStorage) {
    this.storage = storage ?? new InMemoryQueueStorage();

    // Initialize default configurations
    for (const config of DEFAULT_QUEUE_CONFIGURATIONS) {
      this.configurations.set(config.name, config);
      this.queueStates.set(config.name, 'active');
    }
  }

  /**
   * Add job to queue
   */
  async enqueue(queueName: QueueName, job: QueueJob): Promise<boolean> {
    const config = this.configurations.get(queueName);
    if (!config?.enabled) {
      return false;
    }

    // Check queue size limit
    const currentJobs = await this.storage.list(queueName);
    if (currentJobs.length >= config.maxSize) {
      return false;
    }

    // Check queue state
    const state = this.queueStates.get(queueName);
    if (state === 'locked') {
      return false;
    }

    await this.storage.save(queueName, job);
    this.jobIndex.set(job.jobId, { queueName, job });

    return true;
  }

  /**
   * Remove job from queue
   */
  async dequeue(queueName: QueueName): Promise<QueueJob | null> {
    const jobs = await this.storage.list(queueName);
    if (jobs.length === 0) return null;

    const job = jobs[0];
    await this.storage.delete(queueName, job.jobId);
    // Keep job in jobIndex for lookup after dequeue
    return job;
  }

  /**
   * Peek at next job without removing
   */
  async peek(queueName: QueueName): Promise<QueueJob | null> {
    const jobs = await this.storage.list(queueName);
    return jobs[0] ?? null;
  }

  /**
   * Get job by ID from any queue
   */
  async getJob(jobId: string): Promise<QueueJob | null> {
    const index = this.jobIndex.get(jobId);
    if (!index) return null;

    return this.storage.load(index.queueName, jobId);
  }

  /**
   * Get queue for job
   */
  async getJobQueue(jobId: string): Promise<QueueName | null> {
    const index = this.jobIndex.get(jobId);
    return index?.queueName ?? null;
  }

  /**
   * Move job to different queue
   */
  async moveJob(jobId: string, toQueue: QueueName): Promise<boolean> {
    const index = this.jobIndex.get(jobId);
    if (!index) return false;

    const job = index.job;
    await this.storage.delete(index.queueName, jobId);
    await this.storage.save(toQueue, { ...job, queueName: toQueue });
    this.jobIndex.set(jobId, { queueName: toQueue, job: { ...job, queueName: toQueue } });

    return true;
  }

  /**
   * Update job
   */
  async updateJob(jobId: string, updates: Partial<QueueJob>): Promise<QueueJob | null> {
    const index = this.jobIndex.get(jobId);
    if (!index) return null;

    const updatedJob = { ...index.job, ...updates, jobId: index.job.jobId };
    await this.storage.save(index.queueName, updatedJob);
    this.jobIndex.set(jobId, { queueName: index.queueName, job: updatedJob });

    return updatedJob;
  }

  /**
   * Delete job
   */
  async deleteJob(jobId: string): Promise<boolean> {
    const index = this.jobIndex.get(jobId);
    if (!index) return false;

    await this.storage.delete(index.queueName, jobId);
    this.jobIndex.delete(jobId);

    return true;
  }

  /**
   * Get queue jobs
   */
  async getQueueJobs(queueName: QueueName, filters?: JobFilters): Promise<readonly QueueJob[]> {
    return this.storage.list(queueName, filters);
  }

  /**
   * Get queue length
   */
  async getQueueLength(queueName: QueueName): Promise<number> {
    const jobs = await this.storage.list(queueName);
    return jobs.length;
  }

  /**
   * Get queue state
   */
  getQueueState(queueName: QueueName): QueueState {
    return this.queueStates.get(queueName) ?? 'active';
  }

  /**
   * Set queue state
   */
  setQueueState(queueName: QueueName, state: QueueState): void {
    this.queueStates.set(queueName, state);
  }

  /**
   * Get queue configuration
   */
  getQueueConfiguration(queueName: QueueName): QueueConfiguration | undefined {
    return this.configurations.get(queueName);
  }

  /**
   * Get all queue names
   */
  getAllQueueNames(): readonly QueueName[] {
    return Array.from(this.configurations.keys());
  }

  /**
   * Get queue info
   */
  async getQueueInfo(queueName: QueueName): Promise<QueueInfo | null> {
    const config = this.configurations.get(queueName);
    if (!config) return null;

    const length = await this.getQueueLength(queueName);
    const state = this.getQueueState(queueName);

    return {
      name: queueName,
      state,
      length,
      metrics: {
        queueName,
        timestamp: new Date(),
        length,
        processingRate: 0,
        averageWaitTimeMs: 0,
        averageProcessingTimeMs: 0,
        retryCount: 0,
        failureRate: 0,
        dispatchRate: 0,
        throughput: 0,
      },
      configuration: config,
    };
  }

  /**
   * Get all queues info
   */
  async getAllQueuesInfo(): Promise<readonly QueueInfo[]> {
    const queueNames = this.getAllQueueNames();
    const infos: QueueInfo[] = [];

    for (const name of queueNames) {
      const info = await this.getQueueInfo(name);
      if (info) {
        infos.push(info);
      }
    }

    return infos;
  }

  /**
   * Get total jobs across all queues
   */
  async getTotalJobs(): Promise<number> {
    let total = 0;
    for (const name of this.getAllQueueNames()) {
      total += await this.getQueueLength(name);
    }
    return total;
  }

  /**
   * Check if job exists in any queue
   */
  async jobExists(jobId: string): Promise<boolean> {
    return this.jobIndex.has(jobId);
  }

  /**
   * Find job across all queues
   */
  async findJob(jobId: string): Promise<{ queueName: QueueName; job: QueueJob } | null> {
    return this.jobIndex.get(jobId) ?? null;
  }

  /**
   * Clear queue
   */
  async clearQueue(queueName: QueueName): Promise<void> {
    const jobs = await this.storage.list(queueName);
    for (const job of jobs) {
      await this.storage.delete(queueName, job.jobId);
      this.jobIndex.delete(job.jobId);
    }
  }

  /**
   * Clear all queues
   */
  async clearAll(): Promise<void> {
    for (const name of this.getAllQueueNames()) {
      await this.clearQueue(name);
    }
  }
}

// ── Registry Utilities ──────────────────────────────────────────

/**
 * Create queue job
 */
export function createQueueJob(params: {
  jobId: string;
  userId: string;
  sessionId: string;
  operation: import('../engineCapabilityRegistry/RegistryTypes').SupportedOperation;
  inputFile: import('../conversionPipeline/PipelineTypes').InputFile;
  outputFormat: import('../conversionPipeline/PipelineTypes').OutputFormat;
  priority?: JobPriority;
  maxRetries?: number;
  scheduledTime?: Date;
  metadata?: Partial<import('./QueueTypes').JobMetadata>;
}): QueueJob {
  const now = new Date();
  return {
    jobId: params.jobId,
    userId: params.userId,
    sessionId: params.sessionId,
    operation: params.operation,
    inputFile: params.inputFile,
    outputFormat: params.outputFormat,
    priority: params.priority ?? 'normal',
    queueName: 'main',
    status: 'created',
    retryCount: 0,
    maxRetries: params.maxRetries ?? 3,
    scheduledTime: params.scheduledTime ?? null,
    createdAt: now,
    queuedAt: null,
    startedAt: null,
    completedAt: null,
    failureReason: null,
    selectedEngine: null,
    estimatedDuration: 0,
    reservationToken: null,
    metadata: params.metadata ?? {},
    retryHistory: [],
    stateHistory: [{ state: 'created', timestamp: now }],
  };
}
