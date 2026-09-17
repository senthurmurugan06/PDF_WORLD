/**
 * Pipeline Executor
 *
 * Executes pipeline stages in sequence with error handling and progress tracking.
 */

import type {
  ConversionJob,
  PipelineConfiguration,
  PipelineContext,
  PipelineStageHandler,
  PipelineStageId,
  PipelineStageResult,
} from './PipelineTypes';
import { PipelineStateMachine } from './PipelineStateMachine';
import { ProgressTracker } from './ProgressTracker';
import { RetryManager } from './RetryManager';
import { TimeoutManager } from './TimeoutManager';
import { EventPublisher, createStageStartedEvent, createStageCompletedEvent, createJobQueuedEvent } from './EventPublisher';
import { AuditLogger } from './AuditLogger';
import { getEnabledStages } from './PipelineConfiguration';
import { PipelineContextBuilder } from './PipelineContext';

// ── Execution Result ────────────────────────────────────────────

export interface ExecutionResult {
  readonly success: boolean;
  readonly jobId: string;
  readonly completedStages: readonly PipelineStageId[];
  readonly failedStage: PipelineStageId | null;
  readonly output: Record<string, unknown>;
  readonly errors: readonly Error[];
  readonly durationMs: number;
}

// ── Pipeline Executor ───────────────────────────────────────────

export class PipelineExecutor {
  private stateMachine: PipelineStateMachine;
  private progressTracker: ProgressTracker;
  private retryManager: RetryManager;
  private timeoutManager: TimeoutManager;
  private eventPublisher: EventPublisher;
  private auditLogger: AuditLogger;
  private config: PipelineConfiguration;
  private handlers: Map<PipelineStageId, PipelineStageHandler>;

  constructor(
    config: PipelineConfiguration,
    handlers: ReadonlyMap<PipelineStageId, PipelineStageHandler>,
    options?: {
      eventPublisher?: EventPublisher;
      auditLogger?: AuditLogger;
    },
  ) {
    this.config = config;
    this.handlers = new Map(handlers);
    this.stateMachine = new PipelineStateMachine('created');
    this.progressTracker = new ProgressTracker();
    this.retryManager = new RetryManager(config.retryPolicy);
    this.timeoutManager = new TimeoutManager(config.timeouts);
    this.eventPublisher = options?.eventPublisher ?? new EventPublisher();
    this.auditLogger = options?.auditLogger ?? new AuditLogger();
  }

  /**
   * Execute pipeline for a job
   */
  async execute(job: ConversionJob): Promise<ExecutionResult> {
    const startTime = Date.now();
    const completedStages: PipelineStageId[] = [];
    const errors: Error[] = [];
    let failedStage: PipelineStageId | null = null;

    // Create context
    const context = new PipelineContextBuilder()
      .setJob(job)
      .build();

    // Start job timeout
    this.timeoutManager.startJobTimeout(job.jobId, job.timeout.jobTimeoutMs, () => {
      this.stateMachine.transition('timeout', 'Job timeout exceeded');
    });

    // Get enabled stages in order
    const enabledStages = getEnabledStages(this.config);

    try {
      // Transition to queued
      this.stateMachine.transition('queued', 'Job queued for execution');
      this.eventPublisher.publish(createJobQueuedEvent(job.jobId));

      for (const stageConfig of enabledStages) {
        const stageId = stageConfig.stageId;

        // Check if aborted
        if (context.abortSignal.aborted) {
          throw new Error('Pipeline aborted');
        }

        // Check if cancelled
        if (this.stateMachine.getState() === 'cancelled') {
          break;
        }

        // Check if paused
        if (this.stateMachine.getState() === 'paused') {
          await this.waitForResume(job.jobId);
        }

        // Execute stage
        const stageResult = await this.executeStage(job, stageId, context);

        if (stageResult.success) {
          completedStages.push(stageId);
          this.eventPublisher.publish(createStageCompletedEvent(job.jobId, stageId, stageResult.output));
        } else {
          failedStage = stageId;
          errors.push(...(stageResult.errors?.map(e => new Error(e.message)) ?? [new Error('Stage failed')]));

          // Handle retry
          if (this.retryManager.canRetry(job, stageId)) {
            const retryResult = await this.handleRetry(job, stageId, context);
            if (retryResult.success) {
              completedStages.push(stageId);
              failedStage = null;
            } else {
              break;
            }
          } else {
            this.stateMachine.transition('failed', `Stage ${stageId} failed`);
            break;
          }
        }
      }

      // Check final state
      if (this.stateMachine.getState() !== 'failed' && this.stateMachine.getState() !== 'cancelled') {
        this.stateMachine.transition('completed', 'All stages completed');
      }

    } catch (error) {
      errors.push(error instanceof Error ? error : new Error(String(error)));
      this.stateMachine.transition('failed', `Pipeline error: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      this.timeoutManager.clearJobTimeout(job.jobId);
    }

    const durationMs = Date.now() - startTime;

    return {
      success: this.stateMachine.getState() === 'completed',
      jobId: job.jobId,
      completedStages,
      failedStage,
      output: this.collectOutputs(context),
      errors,
      durationMs,
    };
  }

  /**
   * Cancel pipeline execution
   */
  cancel(): boolean {
    if (!this.stateMachine.canCancel()) {
      return false;
    }

    this.stateMachine.transition('cancelled', 'Job cancelled by user');
    return true;
  }

  /**
   * Pause pipeline execution
   */
  pause(): boolean {
    if (!this.stateMachine.canPause()) {
      return false;
    }

    this.stateMachine.transition('paused', 'Job paused by user');
    return true;
  }

  /**
   * Resume pipeline execution
   */
  resume(): boolean {
    if (this.stateMachine.getState() !== 'paused') {
      return false;
    }

    this.stateMachine.transition('queued', 'Job resumed');
    return true;
  }

  /**
   * Get current state
   */
  getState(): import('./PipelineTypes').PipelineState {
    return this.stateMachine.getState();
  }

  /**
   * Get state machine
   */
  getStateMachine(): PipelineStateMachine {
    return this.stateMachine;
  }

  /**
   * Get progress tracker
   */
  getProgressTracker(): ProgressTracker {
    return this.progressTracker;
  }

  /**
   * Get event publisher
   */
  getEventPublisher(): EventPublisher {
    return this.eventPublisher;
  }

  /**
   * Execute a single stage
   */
  private async executeStage(
    job: ConversionJob,
    stageId: PipelineStageId,
    context: PipelineContext,
  ): Promise<PipelineStageResult> {
    const handler = this.handlers.get(stageId);
    if (!handler) {
      return {
        success: false,
        output: {},
        errors: [{
          code: 'HANDLER_NOT_FOUND',
          message: `No handler found for stage: ${stageId}`,
          stage: stageId,
          timestamp: new Date(),
          retryable: false,
        }],
        durationMs: 0,
      };
    }

    // Start tracking
    this.progressTracker.startStage(job.jobId, stageId);
    this.auditLogger.logStageStart(job, stageId);
    this.eventPublisher.publish(createStageStartedEvent(job.jobId, stageId));

    // Start stage timeout
    const stageConfig = this.config.stages.find(s => s.stageId === stageId);
    this.timeoutManager.startStageTimeout(
      job.jobId,
      stageId,
      stageConfig?.timeoutMs,
      () => {
        this.stateMachine.transition('timeout', `Stage ${stageId} timed out`);
      },
    );

    try {
      const result = await handler.execute(context);

      // Clear timeout
      this.timeoutManager.clearStageTimeout(job.jobId, stageId);

      // Complete tracking
      this.progressTracker.completeStage(job.jobId, stageId, result.success);

      // Log audit
      await this.auditLogger.logStageComplete(job, stageId, result.success ? 'success' : 'failure', {
        validationResults: result.errors?.map(e => ({
          ruleId: e.code,
          passed: false,
          message: e.message,
        })) ?? [],
      });

      return result;
    } catch (error) {
      this.timeoutManager.clearStageTimeout(job.jobId, stageId);
      this.progressTracker.completeStage(job.jobId, stageId, false);

      await this.auditLogger.logError(job, stageId, error instanceof Error ? error : new Error(String(error)));

      return {
        success: false,
        output: {},
        errors: [{
          code: 'STAGE_ERROR',
          message: error instanceof Error ? error.message : String(error),
          stage: stageId,
          timestamp: new Date(),
          retryable: true,
        }],
        durationMs: 0,
      };
    }
  }

  /**
   * Handle retry for failed stage
   */
  private async handleRetry(
    job: ConversionJob,
    stageId: PipelineStageId,
    context: PipelineContext,
  ): Promise<PipelineStageResult> {
    this.eventPublisher.publish({
      type: 'retry_started',
      jobId: job.jobId,
      stage: stageId,
      data: { attempt: job.retryCount + 1 },
    });

    this.retryManager.recordAttempt(job.jobId, stageId);
    const delay = this.retryManager.getRetryDelay(job.jobId, stageId);

    // Wait for retry delay
    await new Promise(resolve => setTimeout(resolve, delay));

    // Execute stage again
    const result = await this.executeStage(job, stageId, context);

    if (result.success) {
      this.eventPublisher.publish({
        type: 'retry_completed',
        jobId: job.jobId,
        stage: stageId,
        data: { attempt: job.retryCount + 1, success: true },
      });
    }

    return result;
  }

  /**
   * Wait for resume
   */
  private async waitForResume(_jobId: string): Promise<void> {
    return new Promise(resolve => {
      const checkInterval = setInterval(() => {
        if (this.stateMachine.getState() !== 'paused') {
          clearInterval(checkInterval);
          resolve();
        }
      }, 100);
    });
  }

  /**
   * Collect outputs from context
   */
  private collectOutputs(context: PipelineContext): Record<string, unknown> {
    const outputs: Record<string, unknown> = {};
    for (const [stageId, result] of context.stageOutputs) {
      outputs[stageId] = result.output;
    }
    return outputs;
  }
}

// ── Execution Helpers ───────────────────────────────────────────

/**
 * Create executor from pipeline definition
 */
export function createExecutor(
  config: PipelineConfiguration,
  handlers: ReadonlyMap<PipelineStageId, PipelineStageHandler>,
  options?: {
    eventPublisher?: EventPublisher;
    auditLogger?: AuditLogger;
  },
): PipelineExecutor {
  return new PipelineExecutor(config, handlers, options);
}

/**
 * Execute pipeline with default settings
 */
export async function executePipeline(
  job: ConversionJob,
  config: PipelineConfiguration,
  handlers: ReadonlyMap<PipelineStageId, PipelineStageHandler>,
): Promise<ExecutionResult> {
  const executor = createExecutor(config, handlers);
  return executor.execute(job);
}
