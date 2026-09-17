/**
 * Job Queue Manager
 *
 * Main orchestrator for job queue operations.
 * Coordinates all queue components and manages job lifecycle.
 */

import type {
  QueueJob,
  QueueName,
  JobPriority,
  QueueStatistics,
  QueueMetrics,
  QueueConfiguration,
  QueueInfo,
  DispatchRequest,
  DispatchResult,
  DeadLetterEntry,
  QueueEvent,
  QueueEventListener,
  JobHistoryEntry,
} from './QueueTypes';
import {
  DEFAULT_QUEUE_CONFIGURATIONS,
} from './QueueTypes';
import type { SupportedOperation } from '../engineCapabilityRegistry/RegistryTypes';
import type { InputFile, OutputFormat } from '../conversionPipeline/PipelineTypes';
import { QueueRegistry, createQueueJob } from './QueueRegistry';
import { QueueScheduler } from './QueueScheduler';
import { QueueDispatcher } from './QueueDispatcher';
import { RetryManager } from './RetryManager';
import { DeadLetterManager } from './DeadLetterManager';
import { QueuePersistence } from './QueuePersistence';
import { QueueMetricsManager } from './QueueMetrics';
import { QueueMonitor } from './QueueMonitor';
import { QueueEventEmitter, createJobQueuedEvent, createJobDequeuedEvent, createJobCompletedEvent, createJobFailedEvent, createJobRetriedEvent, createJobCancelledEvent, createJobMovedToDLQEvent } from './QueueEvents';
import { QueueLogger } from './QueueLogger';

// ── Job Queue Manager ───────────────────────────────────────────

export class JobQueueManager {
  private registry: QueueRegistry;
  private scheduler: QueueScheduler;
  private dispatcher: QueueDispatcher;
  private retryManager: RetryManager;
  private deadLetterManager: DeadLetterManager;
  private persistence: QueuePersistence;
  private metricsManager: QueueMetricsManager;
  private monitor: QueueMonitor;
  private eventEmitter: QueueEventEmitter;
  private logger: QueueLogger;
  private dispatchHandler?: (request: DispatchRequest) => Promise<DispatchResult>;

  constructor() {
    // Initialize components
    this.registry = new QueueRegistry();
    this.scheduler = new QueueScheduler(this.registry);
    this.dispatcher = new QueueDispatcher(this.registry);
    this.retryManager = new RetryManager(this.registry);
    this.deadLetterManager = new DeadLetterManager(this.registry);
    this.persistence = new QueuePersistence(this.registry);
    this.metricsManager = new QueueMetricsManager(this.registry);
    this.monitor = new QueueMonitor(this.registry, this.metricsManager);
    this.eventEmitter = new QueueEventEmitter();
    this.logger = new QueueLogger();

    // Setup dispatch handler
    this.dispatcher.setDispatchHandler(async (request) => {
      if (this.dispatchHandler) {
        return this.dispatchHandler(request);
      }
      return {
        success: false,
        jobId: request.jobId,
        workerId: null,
        estimatedStartTime: new Date(),
        estimatedFinishTime: new Date(),
        queuePosition: null,
        reason: 'No dispatch handler configured',
      };
    });
  }

  /**
   * Start queue manager
   */
  start(): void {
    this.scheduler.start();
    this.dispatcher.start();
    this.monitor.start();
    this.logger.info('Job queue manager started');
  }

  /**
   * Stop queue manager
   */
  stop(): void {
    this.scheduler.stop();
    this.dispatcher.stop();
    this.monitor.stop();
    this.logger.info('Job queue manager stopped');
  }

  /**
   * Set dispatch handler
   */
  setDispatchHandler(handler: (request: DispatchRequest) => Promise<DispatchResult>): void {
    this.dispatchHandler = handler;
  }

  /**
   * Enqueue job
   */
  async enqueue(params: {
    jobId: string;
    userId: string;
    sessionId: string;
    operation: SupportedOperation;
    inputFile: InputFile;
    outputFormat: OutputFormat;
    priority?: JobPriority;
    maxRetries?: number;
    scheduledTime?: Date;
    delayMs?: number;
    queueName?: QueueName;
  }): Promise<QueueJob> {
    const queueName = params.queueName ?? 'main';

    // Create queue job
    const job = createQueueJob({
      ...params,
      priority: params.priority ?? 'normal',
      maxRetries: params.maxRetries ?? 3,
    });

    // Set queue name
    const jobWithQueue: QueueJob = { ...job, queueName };

    // Add to queue
    const success = await this.registry.enqueue(queueName, jobWithQueue);
    if (!success) {
      throw new Error(`Failed to enqueue job: ${params.jobId}`);
    }

    // Update job status
    await this.registry.updateJob(params.jobId, {
      status: 'queued',
      queuedAt: new Date(),
    });

    // Emit event
    this.eventEmitter.emit(createJobQueuedEvent(params.jobId, queueName));
    this.logger.logJobQueued({ ...jobWithQueue, status: 'queued' });

    // Handle scheduling
    if (params.scheduledTime) {
      await this.scheduler.scheduleJob(params.jobId, params.scheduledTime);
    } else if (params.delayMs) {
      await this.scheduler.delayJob(params.jobId, params.delayMs);
    }

    return { ...jobWithQueue, status: 'queued' };
  }

  /**
   * Dequeue job
   */
  async dequeue(queueName: QueueName = 'main'): Promise<QueueJob | null> {
    const job = await this.registry.dequeue(queueName);
    if (!job) return null;

    // Update job status
    await this.registry.updateJob(job.jobId, {
      status: 'ready',
    });

    // Emit event
    this.eventEmitter.emit(createJobDequeuedEvent(job.jobId, queueName));
    this.logger.logJobDequeued(job);

    return { ...job, status: 'ready' };
  }

  /**
   * Peek at next job
   */
  async peek(queueName: QueueName = 'main'): Promise<QueueJob | null> {
    return this.registry.peek(queueName);
  }

  /**
   * Complete job
   */
  async completeJob(jobId: string): Promise<boolean> {
    const job = await this.registry.getJob(jobId);
    if (!job) return false;

    // Update job status
    await this.registry.updateJob(jobId, {
      status: 'completed',
      completedAt: new Date(),
    });

    // Move to completed queue
    await this.registry.moveJob(jobId, 'completed');

    // Record completion
    this.metricsManager.recordCompletion(jobId);

    // Emit event
    const durationMs = job.startedAt ? Date.now() - job.startedAt.getTime() : 0;
    this.eventEmitter.emit(createJobCompletedEvent(jobId, job.queueName, durationMs));
    this.logger.logJobCompleted(job, durationMs);

    // Record history
    await this.persistence.recordJobHistory({
      jobId,
      action: 'COMPLETE',
      fromState: 'processing',
      toState: 'completed',
      timestamp: new Date(),
      queueName: job.queueName,
      durationMs,
    });

    return true;
  }

  /**
   * Fail job
   */
  async failJob(jobId: string, reason: string): Promise<boolean> {
    const job = await this.registry.getJob(jobId);
    if (!job) return false;

    // Update job status
    await this.registry.updateJob(jobId, {
      status: 'failed',
      failureReason: reason,
      completedAt: new Date(),
    });

    // Check if should retry
    const canRetry = await this.retryManager.canRetry(jobId);
    if (canRetry) {
      await this.retryManager.retryJob(jobId);
      this.eventEmitter.emit(createJobRetriedEvent(jobId, job.queueName, job.retryCount + 1));
    } else if (job.retryCount >= job.maxRetries) {
      // Move to DLQ
      await this.deadLetterManager.moveToDeadLetter(jobId, reason, job.queueName);
      this.eventEmitter.emit(createJobMovedToDLQEvent(jobId, job.queueName, reason));
      this.logger.logJobMovedToDLQ(job, reason);
    } else {
      // Move to failed queue
      await this.registry.moveJob(jobId, 'cancelled');
    }

    // Emit event
    this.eventEmitter.emit(createJobFailedEvent(jobId, job.queueName, reason));
    this.logger.logJobFailed(job, reason);

    // Record history
    await this.persistence.recordJobHistory({
      jobId,
      action: 'FAIL',
      fromState: 'processing',
      toState: canRetry ? 'retrying' : 'failed',
      timestamp: new Date(),
      queueName: job.queueName,
      reason,
    });

    return true;
  }

  /**
   * Cancel job
   */
  async cancelJob(jobId: string, reason?: string): Promise<boolean> {
    const job = await this.registry.getJob(jobId);
    if (!job) return false;

    // Update job status
    await this.registry.updateJob(jobId, {
      status: 'cancelled',
      failureReason: reason,
    });

    // Move to cancelled queue
    await this.registry.moveJob(jobId, 'cancelled');

    // Emit event
    this.eventEmitter.emit(createJobCancelledEvent(jobId, job.queueName, reason));
    this.logger.logJobCancelled(job, reason);

    // Record history
    await this.persistence.recordJobHistory({
      jobId,
      action: 'CANCEL',
      fromState: job.status,
      toState: 'cancelled',
      timestamp: new Date(),
      queueName: job.queueName,
      reason,
    });

    return true;
  }

  /**
   * Retry job
   */
  async retryJob(jobId: string): Promise<boolean> {
    return this.retryManager.retryJob(jobId);
  }

  /**
   * Move job to queue
   */
  async moveJob(jobId: string, toQueue: QueueName): Promise<boolean> {
    return this.registry.moveJob(jobId, toQueue);
  }

  /**
   * Pause queue
   */
  async pauseQueue(queueName: QueueName): Promise<void> {
    this.registry.setQueueState(queueName, 'paused');
    this.eventEmitter.emit({ type: 'queue_paused', jobId: '', queueName });
    this.logger.logQueuePaused(queueName);
  }

  /**
   * Resume queue
   */
  async resumeQueue(queueName: QueueName): Promise<void> {
    this.registry.setQueueState(queueName, 'active');
    this.eventEmitter.emit({ type: 'queue_resumed', jobId: '', queueName });
    this.logger.logQueueResumed(queueName);
  }

  /**
   * Drain queue
   */
  async drainQueue(queueName: QueueName): Promise<number> {
    this.registry.setQueueState(queueName, 'draining');
    let count = 0;

    let job = await this.registry.dequeue(queueName);
    while (job) {
      await this.registry.moveJob(job.jobId, 'main');
      count++;
      job = await this.registry.dequeue(queueName);
    }

    this.registry.setQueueState(queueName, 'active');
    this.eventEmitter.emit({ type: 'queue_drained', jobId: '', queueName, data: { jobsDrained: count } });
    this.logger.logQueueDrained(queueName, count);

    return count;
  }

  /**
   * Purge queue
   */
  async purgeQueue(queueName: QueueName): Promise<number> {
    const jobs = await this.registry.getQueueJobs(queueName);
    let count = 0;

    for (const job of jobs) {
      await this.registry.deleteJob(job.jobId);
      count++;
    }

    this.eventEmitter.emit({ type: 'queue_purged', jobId: '', queueName, data: { jobsPurged: count } });
    this.logger.logQueuePurged(queueName, count);

    return count;
  }

  /**
   * Get job
   */
  async getJob(jobId: string): Promise<QueueJob | null> {
    return this.registry.getJob(jobId);
  }

  /**
   * Get jobs
   */
  async getJobs(queueName: QueueName): Promise<readonly QueueJob[]> {
    return this.registry.getQueueJobs(queueName);
  }

  /**
   * Get queue
   */
  async getQueue(queueName: QueueName): Promise<readonly QueueJob[]> {
    return this.registry.getQueueJobs(queueName);
  }

  /**
   * Get queue metrics
   */
  async getQueueMetrics(queueName: QueueName): Promise<QueueMetrics> {
    return this.metricsManager.getQueueMetrics(queueName);
  }

  /**
   * Get queue statistics
   */
  async getStatistics(): Promise<QueueStatistics> {
    return this.metricsManager.getStatistics();
  }

  /**
   * Get queue info
   */
  async getQueueInfo(queueName: QueueName): Promise<QueueInfo | null> {
    return this.registry.getQueueInfo(queueName);
  }

  /**
   * Get all queues info
   */
  async getAllQueuesInfo(): Promise<readonly QueueInfo[]> {
    return this.registry.getAllQueuesInfo();
  }

  /**
   * Get DLQ entries
   */
  async getDeadLetterEntries(): Promise<readonly DeadLetterEntry[]> {
    return this.deadLetterManager.getDeadLetterEntries();
  }

  /**
   * Retry from DLQ
   */
  async retryFromDeadLetter(jobId: string): Promise<boolean> {
    return this.deadLetterManager.retryFromDeadLetter(jobId);
  }

  /**
   * Restore from DLQ
   */
  async restoreFromDeadLetter(jobId: string, targetQueue?: QueueName): Promise<boolean> {
    return this.deadLetterManager.restoreFromDeadLetter(jobId, targetQueue);
  }

  /**
   * Get job history
   */
  async getJobHistory(jobId: string): Promise<readonly JobHistoryEntry[]> {
    return this.persistence.getJobHistory(jobId);
  }

  /**
   * Subscribe to events
   */
  onEvent(listener: QueueEventListener): () => void {
    return this.eventEmitter.onAny(listener);
  }

  /**
   * Get event history
   */
  getEventHistory(queueName?: QueueName): readonly QueueEvent[] {
    return this.eventEmitter.getHistory(queueName);
  }

  /**
   * Get health status
   */
  async getHealthStatus(): Promise<{
    status: 'healthy' | 'degraded' | 'critical';
    queueStatuses: Record<QueueName, 'healthy' | 'degraded' | 'critical'>;
    totalAlerts: number;
    criticalAlerts: number;
  }> {
    return this.monitor.getOverallHealth();
  }

  /**
   * Get alerts
   */
  getAlerts(options?: {
    level?: 'info' | 'warning' | 'critical';
    queueName?: QueueName;
    limit?: number;
  }): readonly import('./QueueMonitor').QueueAlert[] {
    return this.monitor.getAlerts(options);
  }

  /**
   * Save state
   */
  async saveState(): Promise<void> {
    await this.persistence.saveAllQueues();
  }

  /**
   * Load state
   */
  async loadState(): Promise<void> {
    await this.persistence.loadAllQueues();
  }

  /**
   * Shutdown
   */
  async shutdown(): Promise<void> {
    this.stop();
    await this.saveState();
    this.logger.info('Job queue manager shut down');
  }
}

// ── Factory Function ────────────────────────────────────────────

/**
 * Create job queue manager
 */
export function createJobQueueManager(): JobQueueManager {
  return new JobQueueManager();
}

/**
 * Get default queue configurations
 */
export function getDefaultQueueConfigurations(): readonly QueueConfiguration[] {
  return DEFAULT_QUEUE_CONFIGURATIONS;
}
