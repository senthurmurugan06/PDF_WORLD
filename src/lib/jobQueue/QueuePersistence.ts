/**
 * Queue Persistence
 *
 * Handles queue state persistence and recovery.
 */

import type {
  QueueJob,
  QueueName,
  JobHistoryEntry,
  QueueStatistics,
} from './QueueTypes';
import { QueueRegistry } from './QueueRegistry';

// ── Persistence Storage ─────────────────────────────────────────

export interface PersistenceStorage {
  save(key: string, data: unknown): Promise<void>;
  load(key: string): Promise<unknown | null>;
  delete(key: string): Promise<void>;
  list(prefix: string): Promise<readonly string[]>;
}

// ── In-Memory Persistence Storage ───────────────────────────────

export class InMemoryPersistenceStorage implements PersistenceStorage {
  private store: Map<string, unknown> = new Map();

  async save(key: string, data: unknown): Promise<void> {
    this.store.set(key, data);
  }

  async load(key: string): Promise<unknown | null> {
    return this.store.get(key) ?? null;
  }

  async delete(key: string): Promise<void> {
    this.store.delete(key);
  }

  async list(prefix: string): Promise<readonly string[]> {
    return Array.from(this.store.keys()).filter(key => key.startsWith(prefix));
  }
}

// ── Queue Persistence ───────────────────────────────────────────

export class QueuePersistence {
  private registry: QueueRegistry;
  private storage: PersistenceStorage;
  private jobHistory: Map<string, JobHistoryEntry[]> = new Map();
  private queueMetricsHistory: Map<QueueName, QueueStatistics[]> = new Map();

  constructor(registry: QueueRegistry, storage?: PersistenceStorage) {
    this.registry = registry;
    this.storage = storage ?? new InMemoryPersistenceStorage();
  }

  /**
   * Save queue state
   */
  async saveQueueState(queueName: QueueName): Promise<void> {
    const jobs = await this.registry.getQueueJobs(queueName);
    const key = `queue:${queueName}:jobs`;
    await this.storage.save(key, jobs);
  }

  /**
   * Load queue state
   */
  async loadQueueState(queueName: QueueName): Promise<readonly QueueJob[]> {
    const key = `queue:${queueName}:jobs`;
    const data = await this.storage.load(key);
    return (data as readonly QueueJob[]) ?? [];
  }

  /**
   * Save all queues
   */
  async saveAllQueues(): Promise<void> {
    const queueNames = this.registry.getAllQueueNames();
    for (const name of queueNames) {
      await this.saveQueueState(name);
    }
  }

  /**
   * Load all queues
   */
  async loadAllQueues(): Promise<void> {
    const queueNames = this.registry.getAllQueueNames();
    for (const name of queueNames) {
      const jobs = await this.loadQueueState(name);
      for (const job of jobs) {
        await this.registry.enqueue(name, job);
      }
    }
  }

  /**
   * Record job history
   */
  async recordJobHistory(entry: JobHistoryEntry): Promise<void> {
    const history = this.jobHistory.get(entry.jobId) ?? [];
    history.push(entry);
    this.jobHistory.set(entry.jobId, history);

    // Persist history
    const key = `history:${entry.jobId}`;
    await this.storage.save(key, history);
  }

  /**
   * Get job history
   */
  async getJobHistory(jobId: string): Promise<readonly JobHistoryEntry[]> {
    return this.jobHistory.get(jobId) ?? [];
  }

  /**
   * Record queue metrics
   */
  async recordQueueMetrics(queueName: QueueName, metrics: QueueStatistics): Promise<void> {
    const history = this.queueMetricsHistory.get(queueName) ?? [];
    history.push(metrics);

    // Keep only last 1000 entries
    if (history.length > 1000) {
      history.shift();
    }

    this.queueMetricsHistory.set(queueName, history);
  }

  /**
   * Get queue metrics history
   */
  async getQueueMetricsHistory(
    queueName: QueueName,
    limit: number = 100,
  ): Promise<readonly QueueStatistics[]> {
    const history = this.queueMetricsHistory.get(queueName) ?? [];
    return history.slice(-limit);
  }

  /**
   * Save job
   */
  async saveJob(job: QueueJob): Promise<void> {
    const key = `job:${job.jobId}`;
    await this.storage.save(key, job);
  }

  /**
   * Load job
   */
  async loadJob(jobId: string): Promise<QueueJob | null> {
    const key = `job:${jobId}`;
    const data = await this.storage.load(key);
    return (data as QueueJob) ?? null;
  }

  /**
   * Delete job
   */
  async deleteJob(jobId: string): Promise<void> {
    const key = `job:${jobId}`;
    await this.storage.delete(key);
  }

  /**
   * Save queue configuration
   */
  async saveQueueConfiguration(queueName: QueueName, config: unknown): Promise<void> {
    const key = `config:${queueName}`;
    await this.storage.save(key, config);
  }

  /**
   * Load queue configuration
   */
  async loadQueueConfiguration(queueName: QueueName): Promise<unknown | null> {
    const key = `config:${queueName}`;
    return this.storage.load(key);
  }

  /**
   * Get persistence statistics
   */
  async getPersistenceStatistics(): Promise<{
    totalJobsSaved: number;
    totalHistoryEntries: number;
    totalMetricsEntries: number;
    storageSize: number;
  }> {
    const jobKeys = await this.storage.list('job:');
    const historyKeys = await this.storage.list('history:');
    const metricsKeys = await this.storage.list('queue:');

    return {
      totalJobsSaved: jobKeys.length,
      totalHistoryEntries: historyKeys.length,
      totalMetricsEntries: metricsKeys.length,
      storageSize: jobKeys.length + historyKeys.length + metricsKeys.length,
    };
  }

  /**
   * Clear all persistence data
   */
  async clearAll(): Promise<void> {
    this.jobHistory.clear();
    this.queueMetricsHistory.clear();
  }

  /**
   * Export queue state
   */
  async exportQueueState(): Promise<{
    queues: Record<string, readonly QueueJob[]>;
    history: Record<string, readonly JobHistoryEntry[]>;
    metrics: Record<string, readonly QueueStatistics[]>;
  }> {
    const queues: Record<string, readonly QueueJob[]> = {};
    const history: Record<string, readonly JobHistoryEntry[]> = {};
    const metrics: Record<string, readonly QueueStatistics[]> = {};

    const queueNames = this.registry.getAllQueueNames();
    for (const name of queueNames) {
      queues[name] = await this.registry.getQueueJobs(name);
      history[name] = [];
      metrics[name] = this.queueMetricsHistory.get(name) ?? [];
    }

    for (const [jobId, entries] of this.jobHistory) {
      history[jobId] = entries;
    }

    return { queues, history, metrics };
  }

  /**
   * Import queue state
   */
  async importQueueState(state: {
    queues: Record<string, readonly QueueJob[]>;
    history?: Record<string, readonly JobHistoryEntry[]>;
    metrics?: Record<string, readonly QueueStatistics[]>;
  }): Promise<void> {
    // Import queues
    for (const [queueName, jobs] of Object.entries(state.queues)) {
      for (const job of jobs) {
        await this.registry.enqueue(queueName as QueueName, job);
      }
    }

    // Import history
    if (state.history) {
      for (const [jobId, entries] of Object.entries(state.history)) {
        this.jobHistory.set(jobId, entries as JobHistoryEntry[]);
      }
    }

    // Import metrics
    if (state.metrics) {
      for (const [queueName, metrics] of Object.entries(state.metrics)) {
        this.queueMetricsHistory.set(queueName as QueueName, metrics as QueueStatistics[]);
      }
    }
  }
}

// ── Persistence Utilities ───────────────────────────────────────

/**
 * Create persistence manager
 */
export function createPersistence(
  registry: QueueRegistry,
  storage?: PersistenceStorage,
): QueuePersistence {
  return new QueuePersistence(registry, storage);
}

/**
 * Format persistence statistics
 */
export function formatPersistenceStats(stats: {
  totalJobsSaved: number;
  totalHistoryEntries: number;
  totalMetricsEntries: number;
  storageSize: number;
}): string {
  return [
    `Jobs Saved: ${stats.totalJobsSaved}`,
    `History Entries: ${stats.totalHistoryEntries}`,
    `Metrics Entries: ${stats.totalMetricsEntries}`,
    `Storage Size: ${stats.storageSize}`,
  ].join('\n');
}
