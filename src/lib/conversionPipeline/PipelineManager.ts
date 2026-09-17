/**
 * Pipeline Manager
 *
 * Main orchestrator for the conversion pipeline.
 * Coordinates all pipeline components and manages workflow execution.
 */

import type {
  ConversionJob,
  InputFile,
  OutputFormat,
  JobPriority,
  PipelineConfiguration,
  PipelineStageId,
  PipelineStageHandler,
  PipelineState,
  ProgressSnapshot,
  AuditLogEntry,
  PipelineEvent,
  PipelineEventListener,
  PipelineEventType,
} from './PipelineTypes';
import type { DocumentAnalysis } from '../analyzers/types';
import type { ComplexityResult } from '../complexityAnalyzer/ComplexityTypes';
import type { SelectionResult } from '../engineSelector/SelectionTypes';
import { createStandardPipeline } from './PipelineBuilder';
import { PipelineExecutor, ExecutionResult } from './PipelineExecutor';
import { JobManager } from './JobManager';
import { EventPublisher } from './EventPublisher';
import { AuditLogger } from './AuditLogger';
import { ProgressTracker } from './ProgressTracker';

// ── Pipeline Manager ────────────────────────────────────────────

export class PipelineManager {
  private jobManager: JobManager;
  private eventPublisher: EventPublisher;
  private auditLogger: AuditLogger;
  private progressTracker: ProgressTracker;
  private executors: Map<string, PipelineExecutor> = new Map();
  private config: PipelineConfiguration;
  private handlers: ReadonlyMap<PipelineStageId, PipelineStageHandler>;

  constructor(options?: {
    config?: PipelineConfiguration;
    handlers?: ReadonlyMap<PipelineStageId, PipelineStageHandler>;
    jobManager?: JobManager;
    eventPublisher?: EventPublisher;
    auditLogger?: AuditLogger;
  }) {
    const pipeline = options?.config
      ? { config: options.config, handlers: options.handlers ?? new Map() }
      : createStandardPipeline();

    this.config = pipeline.config;
    this.handlers = pipeline.handlers;
    this.jobManager = options?.jobManager ?? new JobManager();
    this.eventPublisher = options?.eventPublisher ?? new EventPublisher();
    this.auditLogger = options?.auditLogger ?? new AuditLogger();
    this.progressTracker = new ProgressTracker();
  }

  /**
   * Submit a new conversion job
   */
  async submitJob(params: {
    userId: string;
    sessionId: string;
    operation: ConversionJob['operation'];
    inputFile: InputFile;
    outputFormat: OutputFormat;
    priority?: JobPriority;
    documentAnalysis?: DocumentAnalysis;
    complexityResult?: ComplexityResult;
    selectionResult?: SelectionResult;
  }): Promise<ConversionJob> {
    const job = await this.jobManager.createJob({
      userId: params.userId,
      sessionId: params.sessionId,
      operation: params.operation,
      inputFile: params.inputFile,
      outputFormat: params.outputFormat,
      priority: params.priority,
    });

    this.eventPublisher.publish({
      type: 'job_created',
      jobId: job.jobId,
      data: {
        operation: params.operation,
        inputFormat: params.inputFile.fileExtension,
        outputFormat: params.outputFormat,
      },
    });

    return job;
  }

  /**
   * Execute a conversion job
   */
  async executeJob(
    jobId: string,
    options?: {
      documentAnalysis?: DocumentAnalysis;
      complexityResult?: ComplexityResult;
      selectionResult?: SelectionResult;
    },
  ): Promise<ExecutionResult> {
    const job = await this.jobManager.getJob(jobId);
    if (!job) {
      throw new Error(`Job not found: ${jobId}`);
    }

    // Create executor for this job
    const executor = new PipelineExecutor(
      this.config,
      this.handlers,
      {
        eventPublisher: this.eventPublisher,
        auditLogger: this.auditLogger,
      },
    );

    this.executors.set(jobId, executor);

    try {
      // Update job with analysis results if provided
      if (options?.documentAnalysis || options?.complexityResult || options?.selectionResult) {
        await this.jobManager.updateJob(jobId, {
          ...(options.documentAnalysis && {}),
          ...(options.complexityResult && {}),
          ...(options.selectionResult && {}),
        });
      }

      // Execute pipeline
      const result = await executor.execute(job);

      // Update job status based on result
      if (result.success) {
        await this.jobManager.updateStatus(jobId, 'completed');
      } else {
        await this.jobManager.updateStatus(jobId, 'failed');
      }

      return result;
    } finally {
      this.executors.delete(jobId);
    }
  }

  /**
   * Cancel a running job
   */
  async cancelJob(jobId: string): Promise<boolean> {
    const executor = this.executors.get(jobId);
    if (executor) {
      const cancelled = executor.cancel();
      if (cancelled) {
        await this.jobManager.cancelJob(jobId);
        this.eventPublisher.publish({
          type: 'job_cancelled',
          jobId,
          data: { reason: 'User cancelled' },
        });
        return true;
      }
    }

    // Try to cancel via job manager
    const job = await this.jobManager.cancelJob(jobId);
    return job !== null;
  }

  /**
   * Pause a running job
   */
  async pauseJob(jobId: string): Promise<boolean> {
    const executor = this.executors.get(jobId);
    if (executor) {
      const paused = executor.pause();
      if (paused) {
        await this.jobManager.pauseJob(jobId);
        return true;
      }
    }
    return false;
  }

  /**
   * Resume a paused job
   */
  async resumeJob(jobId: string): Promise<boolean> {
    const executor = this.executors.get(jobId);
    if (executor) {
      const resumed = executor.resume();
      if (resumed) {
        await this.jobManager.resumeJob(jobId);
        return true;
      }
    }
    return false;
  }

  /**
   * Get job status
   */
  async getJobStatus(jobId: string): Promise<ConversionJob | null> {
    return this.jobManager.getJob(jobId);
  }

  /**
   * Get job progress
   */
  async getJobProgress(jobId: string): Promise<ProgressSnapshot | null> {
    const job = await this.jobManager.getJob(jobId);
    if (!job) return null;

    return this.progressTracker.getSnapshot(job);
  }

  /**
   * Get active jobs
   */
  async getActiveJobs(): Promise<readonly ConversionJob[]> {
    return this.jobManager.getActiveJobs();
  }

  /**
   * Get queued jobs
   */
  async getQueuedJobs(): Promise<readonly ConversionJob[]> {
    return this.jobManager.getQueuedJobs();
  }

  /**
   * Get user jobs
   */
  async getUserJobs(userId: string, limit?: number): Promise<readonly ConversionJob[]> {
    return this.jobManager.getUserJobs(userId, limit);
  }

  /**
   * Get audit trail for job
   */
  async getAuditTrail(jobId: string): Promise<readonly AuditLogEntry[]> {
    return this.auditLogger.getAuditTrail(jobId);
  }

  /**
   * Get audit summary for job
   */
  async getAuditSummary(jobId: string): Promise<{
    totalStages: number;
    successfulStages: number;
    failedStages: number;
    skippedStages: number;
    totalDurationMs: number;
    averageStageDurationMs: number;
    retriesUsed: number;
    enginesUsed: readonly string[];
    workersUsed: readonly string[];
  }> {
    return this.auditLogger.getAuditSummary(jobId);
  }

  /**
   * Subscribe to pipeline events
   */
  onEvent(listener: PipelineEventListener): () => void {
    return this.eventPublisher.onAny(listener);
  }

  /**
   * Subscribe to specific event type
   */
  onEventType(
    eventType: PipelineEventType,
    listener: PipelineEventListener,
  ): () => void {
    return this.eventPublisher.on(eventType, listener);
  }

  /**
   * Get event history for job
   */
  getEventHistory(jobId: string): readonly PipelineEvent[] {
    return this.eventPublisher.getHistory(jobId);
  }

  /**
   * Get pipeline configuration
   */
  getConfiguration(): PipelineConfiguration {
    return this.config;
  }

  /**
   * Update pipeline configuration
   */
  updateConfiguration(config: Partial<PipelineConfiguration>): void {
    this.config = {
      ...this.config,
      ...config,
    };
  }

  /**
   * Get pipeline statistics
   */
  async getStatistics(): Promise<{
    totalJobs: number;
    activeJobs: number;
    queuedJobs: number;
    completedJobs: number;
    failedJobs: number;
    averageJobDuration: number;
  }> {
    const allJobs = await this.jobManager.listJobs();
    const activeJobs = allJobs.filter(j =>
      !['completed', 'failed', 'cancelled', 'timeout'].includes(j.status),
    );
    const completedJobs = allJobs.filter(j => j.status === 'completed');
    const failedJobs = allJobs.filter(j => j.status === 'failed');

    const completedDurations = completedJobs
      .filter(j => j.completedAt && j.startedAt)
      .map(j => j.completedAt!.getTime() - j.startedAt!.getTime());

    const averageDuration = completedDurations.length > 0
      ? completedDurations.reduce((a, b) => a + b, 0) / completedDurations.length
      : 0;

    return {
      totalJobs: allJobs.length,
      activeJobs: activeJobs.length,
      queuedJobs: allJobs.filter(j => j.status === 'queued').length,
      completedJobs: completedJobs.length,
      failedJobs: failedJobs.length,
      averageJobDuration: averageDuration,
    };
  }

  /**
   * Clear completed jobs older than specified time
   */
  async clearOldJobs(olderThanMs: number): Promise<number> {
    const allJobs = await this.jobManager.listJobs();
    const now = Date.now();
    let cleared = 0;

    for (const job of allJobs) {
      if (
        ['completed', 'failed', 'cancelled'].includes(job.status) &&
        job.completedAt &&
        now - job.completedAt.getTime() > olderThanMs
      ) {
        await this.jobManager.deleteJob(job.jobId);
        cleared++;
      }
    }

    return cleared;
  }

  /**
   * Shutdown pipeline manager
   */
  async shutdown(): Promise<void> {
    // Cancel all active jobs
    const activeJobs = await this.jobManager.getActiveJobs();
    for (const job of activeJobs) {
      await this.cancelJob(job.jobId);
    }

    this.executors.clear();
  }
}

// ── Convenience Functions ───────────────────────────────────────

/**
 * Create pipeline manager with default configuration
 */
export function createPipelineManager(
  options?: ConstructorParameters<typeof PipelineManager>[0],
): PipelineManager {
  return new PipelineManager(options);
}

/**
 * Quick submit and execute
 */
export async function convertDocument(params: {
  userId: string;
  sessionId: string;
  operation: ConversionJob['operation'];
  inputFile: InputFile;
  outputFormat: OutputFormat;
  priority?: JobPriority;
}): Promise<ExecutionResult> {
  const manager = createPipelineManager();

  const job = await manager.submitJob(params);
  return manager.executeJob(job.jobId);
}

/**
 * Format job status for display
 */
export function formatJobStatus(job: ConversionJob): string {
  const status = job.status.toUpperCase();
  const progress = job.progress.overallProgress;
  const stage = job.currentStage;

  return `[${status}] ${stage} (${progress}%)`;
}

/**
 * Get status color for UI
 */
export function getStatusColor(status: PipelineState): string {
  const colors: Record<PipelineState, string> = {
    created: 'gray',
    queued: 'blue',
    validating: 'yellow',
    analyzing: 'yellow',
    selecting_engine: 'yellow',
    waiting_for_worker: 'orange',
    processing: 'blue',
    validating_output: 'yellow',
    storing: 'green',
    generating_link: 'green',
    completed: 'green',
    failed: 'red',
    cancelled: 'gray',
    paused: 'yellow',
    timeout: 'red',
  };

  return colors[status] ?? 'gray';
}
