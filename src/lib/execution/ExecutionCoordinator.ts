/**
 * Execution Coordinator
 *
 * Main coordination logic for executing jobs.
 */

import type {
  ExecutionRecord,
  ExecutionState,
  ExecutionError,
  ExecutionProgress,
  ExecutionTiming,
  StartExecutionRequest,
  ExecutionResult,
  ExecutionConfiguration,
} from './ExecutionTypes';
import { isTerminalState } from './ExecutionTypes';
import { ExecutionContext } from './ExecutionContext';
import { ExecutionLifecycle } from './ExecutionLifecycle';
import { WorkerCoordinator } from './WorkerCoordinator';
import { ProgressTracker } from './ProgressTracker';
import { RetryCoordinator } from './RetryCoordinator';
import { ResourceManager } from './ResourceManager';
import { CancellationManager } from './CancellationManager';
import { TimeoutManager } from './TimeoutManager';
import { ExecutionEventEmitter, createExecutionCreatedEvent, createWorkerAllocatedEvent, createExecutionCompletedEvent, createExecutionFailedEvent, createExecutionCancelledEvent, createExecutionRetriedEvent, createTimeoutOccurredEvent } from './ExecutionEvents';
import { ExecutionLogger } from './ExecutionLogger';
import { ExecutionMetricsManager } from './ExecutionMetrics';

// ── Execution Coordinator ───────────────────────────────────────

export class ExecutionCoordinator {
  private executions: Map<string, ExecutionRecord> = new Map();
  private contextMap: Map<string, ExecutionContext> = new Map();
  private lifecycle: ExecutionLifecycle;
  private workerCoordinator: WorkerCoordinator;
  private progressTracker: ProgressTracker;
  private retryCoordinator: RetryCoordinator;
  private resourceManager: ResourceManager;
  private cancellationManager: CancellationManager;
  private timeoutManager: TimeoutManager;
  private eventEmitter: ExecutionEventEmitter;
  private logger: ExecutionLogger;
  private metricsManager: ExecutionMetricsManager;
  private config: ExecutionConfiguration;

  constructor(config?: Partial<ExecutionConfiguration>) {
    this.config = {
      maxConcurrentExecutions: config?.maxConcurrentExecutions ?? 10,
      defaultTimeoutMs: config?.defaultTimeoutMs ?? 300000,
      maxRetries: config?.maxRetries ?? 3,
      retryBackoffMs: config?.retryBackoffMs ?? 1000,
      retryMaxBackoffMs: config?.retryMaxBackoffMs ?? 30000,
      heartbeatIntervalMs: config?.heartbeatIntervalMs ?? 30000,
      progressUpdateIntervalMs: config?.progressUpdateIntervalMs ?? 5000,
      cleanupIntervalMs: config?.cleanupIntervalMs ?? 60000,
      timeouts: {
        workerTimeoutMs: config?.timeouts?.workerTimeoutMs ?? 60000,
        executionTimeoutMs: config?.timeouts?.executionTimeoutMs ?? 300000,
        stageTimeoutMs: config?.timeouts?.stageTimeoutMs ?? 120000,
        storageTimeoutMs: config?.timeouts?.storageTimeoutMs ?? 60000,
        validationTimeoutMs: config?.timeouts?.validationTimeoutMs ?? 60000,
      },
      resources: {
        defaultMemoryBytes: config?.resources?.defaultMemoryBytes ?? 256 * 1024 * 1024,
        maxMemoryBytes: config?.resources?.maxMemoryBytes ?? 1024 * 1024 * 1024,
        cpuReservationEnabled: config?.resources?.cpuReservationEnabled ?? true,
      },
    };

    this.lifecycle = new ExecutionLifecycle();
    this.workerCoordinator = new WorkerCoordinator();
    this.progressTracker = new ProgressTracker();
    this.retryCoordinator = new RetryCoordinator({
      maxRetries: this.config.maxRetries,
      backoffMs: this.config.retryBackoffMs,
      maxBackoffMs: this.config.retryMaxBackoffMs,
    });
    this.resourceManager = new ResourceManager(this.config.resources);
    this.cancellationManager = new CancellationManager();
    this.timeoutManager = new TimeoutManager(this.config.timeouts);
    this.eventEmitter = new ExecutionEventEmitter();
    this.logger = new ExecutionLogger();
    this.metricsManager = new ExecutionMetricsManager();
  }

  /**
   * Start execution
   */
  async startExecution(request: StartExecutionRequest): Promise<ExecutionRecord> {
    // Create execution context
    const context = ExecutionContext.create({
      jobId: request.jobId,
      pipelineId: request.pipelineId,
      userId: request.userId,
      sessionId: request.sessionId,
      operation: request.operation,
      inputFile: request.inputFile,
      outputFormat: request.outputFormat,
      priority: request.priority,
      maxRetries: request.maxRetries,
      timeoutMs: request.timeoutMs,
      pipelineMetadata: request.pipelineMetadata,
    });

    // Create execution record
    const now = new Date();
    const record: ExecutionRecord = {
      executionId: context.executionId,
      jobId: request.jobId,
      pipelineId: request.pipelineId,
      userId: request.userId,
      sessionId: request.sessionId,
      state: 'created',
      previousState: null,
      stateChangedAt: now,
      workerId: null,
      engineId: null,
      operation: request.operation,
      priority: request.priority ?? 'normal',
      retryCount: 0,
      maxRetries: request.maxRetries ?? this.config.maxRetries,
      timeoutMs: request.timeoutMs ?? this.config.defaultTimeoutMs,
      createdAt: now,
      startedAt: null,
      completedAt: null,
      failedAt: null,
      pausedAt: null,
      resumedAt: null,
      cancelledAt: null,
      error: null,
      progress: {
        overall: 0,
        stage: 0,
        stageName: 'created',
        currentWorker: null,
        currentEngine: null,
        elapsedTime: 0,
        estimatedRemainingTime: null,
        bytesProcessed: 0,
        totalBytes: request.inputFile.size,
      },
      resources: {
        workerId: null,
        cpuReserved: false,
        memoryReserved: false,
        memoryReservedBytes: 0,
        timeoutMs: request.timeoutMs ?? this.config.defaultTimeoutMs,
        temporaryResources: [],
      },
      timing: {
        createdAt: now,
        queuedAt: null,
        startedAt: null,
        allocatedAt: null,
        preparedAt: null,
        executingAt: null,
        uploadingAt: null,
        validatingAt: null,
        completedAt: null,
        failedAt: null,
        totalDurationMs: 0,
        queueDurationMs: 0,
        allocationDurationMs: 0,
        preparationDurationMs: 0,
        executionDurationMs: 0,
        uploadDurationMs: 0,
        validationDurationMs: 0,
      },
      retryHistory: [],
      stateHistory: [{ state: 'created', timestamp: now, reason: 'Execution created', changedBy: request.userId }],
    };

    // Store record and context
    this.executions.set(context.executionId, record);
    this.contextMap.set(context.executionId, context);

    // Initialize progress
    this.progressTracker.initialize(context.executionId, request.inputFile.size);

    // Create cancellation token
    this.cancellationManager.createToken(context.executionId);

    // Record metrics
    this.metricsManager.recordExecutionStart(context.executionId);
    this.metricsManager.recordStateChange('created');

    // Emit event
    this.eventEmitter.emit(createExecutionCreatedEvent(context.executionId, request.jobId, {
      operation: request.operation,
      priority: request.priority,
    }));

    // Log
    this.logger.logExecutionStart(context.executionId, request.jobId, request.operation);
    this.logger.recordAudit({
      executionId: context.executionId,
      jobId: request.jobId,
      action: 'EXECUTION_STARTED',
      userId: request.userId,
    });

    return record;
  }

  /**
   * Execute job
   */
  async executeJob(executionId: string): Promise<ExecutionResult> {
    const record = this.executions.get(executionId);
    if (!record) {
      return {
        success: false,
        executionId,
        outputFile: null,
        timing: this.createEmptyTiming(),
        error: { type: 'unexpected_exception', message: 'Execution not found', code: 'NOT_FOUND', stack: null, timestamp: new Date(), workerId: null, engineId: null },
      };
    }

    const context = this.contextMap.get(executionId);
    if (!context) {
      return {
        success: false,
        executionId,
        outputFile: null,
        timing: record.timing,
        error: { type: 'unexpected_exception', message: 'Context not found', code: 'NOT_FOUND', stack: null, timestamp: new Date(), workerId: null, engineId: null },
      };
    }

    try {
      // Transition to waiting
      this.transitionState(executionId, 'waiting', 'Starting execution');

      // Allocate worker
      this.transitionState(executionId, 'allocating_worker', 'Allocating worker');
      const workerResult = await this.workerCoordinator.reserveWorker({
        executionId,
        jobId: record.jobId,
        operation: record.operation,
        requiredCapabilities: [record.operation],
        timeoutMs: record.timeoutMs,
        priority: record.priority,
      });

      if (!workerResult.success || !workerResult.workerId) {
        return this.handleFailure(executionId, {
          type: 'worker_crash',
          message: workerResult.error ?? 'Failed to allocate worker',
          code: 'WORKER_ALLOCATION_FAILED',
          stack: null,
          timestamp: new Date(),
          workerId: null,
          engineId: null,
        });
      }

      // Update record with worker
      this.updateRecord(executionId, { workerId: workerResult.workerId, engineId: workerResult.workerInfo?.workerType ?? null });
      this.workerCoordinator.getReservedWorker(executionId);
      this.progressTracker.setWorker(executionId, workerResult.workerId);
      this.eventEmitter.emit(createWorkerAllocatedEvent(executionId, record.jobId, workerResult.workerId));

      // Prepare execution
      this.transitionState(executionId, 'preparing', 'Preparing execution');
      this.progressTracker.updateStage(executionId, 20, 'preparing');

      // Execute
      this.transitionState(executionId, 'executing', 'Executing conversion');
      this.progressTracker.updateStage(executionId, 40, 'executing');

      // Start execution timeout
      this.timeoutManager.startTimeout(executionId, 'execution', record.timeoutMs, () => {
        this.handleTimeout(executionId, 'execution');
      });

      // Simulate execution (in real implementation, this would call the worker)
      await this.simulateExecution(executionId);

      // Check for cancellation
      if (this.cancellationManager.isCancelled(executionId)) {
        return this.handleCancellation(executionId, 'Cancelled during execution');
      }

      // Upload output
      this.transitionState(executionId, 'uploading_output', 'Uploading output');
      this.progressTracker.updateStage(executionId, 70, 'uploading_output');

      // Validate
      this.transitionState(executionId, 'validating', 'Validating output');
      this.progressTracker.updateStage(executionId, 90, 'validating');

      // Complete
      this.transitionState(executionId, 'completed', 'Execution completed');
      this.progressTracker.markCompleted(executionId);

      // Release worker
      await this.workerCoordinator.releaseWorker(executionId);

      // Release resources
      this.resourceManager.release(executionId);

      // Cancel timeouts
      this.timeoutManager.cancelAllTimeouts(executionId);

      // Record metrics
      const duration = this.metricsManager.recordExecutionEnd(executionId);
      this.metricsManager.recordStateChange('completed');

      // Update timing
      const timing = this.updateTiming(record, 'completed');

      // Emit event
      this.eventEmitter.emit(createExecutionCompletedEvent(executionId, record.jobId, { duration }));

      // Log
      this.logger.logExecutionEnd(executionId, record.jobId, true, duration);
      this.logger.recordAudit({
        executionId,
        jobId: record.jobId,
        action: 'EXECUTION_COMPLETED',
        userId: record.userId,
      });

      return {
        success: true,
        executionId,
        outputFile: context.outputFile,
        timing,
        error: null,
      };
    } catch (error) {
      return this.handleFailure(executionId, {
        type: 'unexpected_exception',
        message: error instanceof Error ? error.message : 'Unknown error',
        code: 'UNEXPECTED_ERROR',
        stack: error instanceof Error ? error.stack ?? null : null,
        timestamp: new Date(),
        workerId: record.workerId,
        engineId: record.engineId,
      });
    }
  }

  /**
   * Pause execution
   */
  async pauseExecution(executionId: string): Promise<boolean> {
    const record = this.executions.get(executionId);
    if (!record) return false;

    if (record.state !== 'executing' && record.state !== 'uploading_output' && record.state !== 'validating') {
      return false;
    }

    this.transitionState(executionId, 'paused', 'Paused by user');
    this.eventEmitter.emit({ type: 'execution_paused', executionId, jobId: record.jobId, timestamp: new Date(), data: {} });

    return true;
  }

  /**
   * Resume execution
   */
  async resumeExecution(executionId: string): Promise<boolean> {
    const record = this.executions.get(executionId);
    if (!record || record.state !== 'paused') return false;

    this.transitionState(executionId, 'executing', 'Resumed by user');
    this.eventEmitter.emit({ type: 'execution_resumed', executionId, jobId: record.jobId, timestamp: new Date(), data: {} });

    return true;
  }

  /**
   * Cancel execution
   */
  async cancelExecution(executionId: string, reason: string, cancelledBy: string): Promise<boolean> {
    const record = this.executions.get(executionId);
    if (!record) return false;

    if (isTerminalState(record.state) || record.state === 'cancelled') {
      return false;
    }

    // Cancel token
    this.cancellationManager.cancel(executionId, reason, cancelledBy);

    // Release worker
    await this.workerCoordinator.releaseWorker(executionId);

    // Release resources
    this.resourceManager.release(executionId);

    // Cancel timeouts
    this.timeoutManager.cancelAllTimeouts(executionId);

    // Transition state
    this.transitionState(executionId, 'cancelled', reason);

    // Update timing
    this.updateTiming(record, 'cancelled');

    // Emit event
    this.eventEmitter.emit(createExecutionCancelledEvent(executionId, record.jobId, reason));

    // Log
    this.logger.logCancellation(executionId, reason, cancelledBy);
    this.logger.recordAudit({
      executionId,
      jobId: record.jobId,
      action: 'EXECUTION_CANCELLED',
      userId: cancelledBy,
    });

    return true;
  }

  /**
   * Retry execution
   */
  async retryExecution(executionId: string): Promise<boolean> {
    const record = this.executions.get(executionId);
    if (!record) return false;

    if (record.state !== 'failed' && record.state !== 'timeout') {
      return false;
    }

    if (!this.retryCoordinator.canRetry(executionId, record.retryCount)) {
      return false;
    }

    // Determine retry strategy
    const failureType = record.error?.type ?? 'unexpected_exception';
    const strategy = this.retryCoordinator.determineRetryStrategy(failureType, record.retryCount, record.workerId);

    // Record retry
    this.retryCoordinator.recordRetry(executionId, record.retryCount + 1, strategy, record.error?.message ?? 'Unknown', record.workerId, record.engineId);

    // Update record
    this.updateRecord(executionId, { retryCount: record.retryCount + 1 });

    // Transition state
    this.transitionState(executionId, 'retrying', `Retrying with strategy: ${strategy}`);

    // Schedule retry
    const delayMs = this.retryCoordinator.calculateRetryDelay(record.retryCount);
    this.retryCoordinator.scheduleRetry(executionId, delayMs, () => {
      this.transitionState(executionId, 'waiting', 'Retry scheduled');
    });

    // Emit event
    this.eventEmitter.emit(createExecutionRetriedEvent(executionId, record.jobId, record.retryCount + 1, { strategy }));

    // Log
    this.logger.logRetry(executionId, record.retryCount + 1, strategy, record.error?.message ?? 'Unknown');
    this.logger.recordAudit({
      executionId,
      jobId: record.jobId,
      action: 'EXECUTION_RETRIED',
      userId: record.userId,
    });

    return true;
  }

  /**
   * Get execution
   */
  getExecution(executionId: string): ExecutionRecord | null {
    return this.executions.get(executionId) ?? null;
  }

  /**
   * Get execution status
   */
  getExecutionStatus(executionId: string): ExecutionState | null {
    return this.executions.get(executionId)?.state ?? null;
  }

  /**
   * Get execution progress
   */
  getExecutionProgress(executionId: string): ExecutionProgress | null {
    return this.progressTracker.getProgress(executionId);
  }

  /**
   * Get execution metrics
   */
  getExecutionMetrics() {
    return this.metricsManager.getMetrics();
  }

  /**
   * Get all executions
   */
  getAllExecutions(): readonly ExecutionRecord[] {
    return Array.from(this.executions.values());
  }

  /**
   * Get active executions
   */
  getActiveExecutions(): readonly ExecutionRecord[] {
    return Array.from(this.executions.values()).filter(e => !isTerminalState(e.state));
  }

  // ── Private Methods ─────────────────────────────────────────

  /**
   * Transition state
   */
  private transitionState(executionId: string, newState: ExecutionState, reason: string): void {
    const record = this.executions.get(executionId);
    if (!record) return;

    const oldState = record.state;
    this.lifecycle.recordTransition(executionId, oldState, newState, reason, null);
    this.metricsManager.recordStateChange(newState);

    this.executions.set(executionId, {
      ...record,
      state: newState,
      previousState: oldState,
      stateChangedAt: new Date(),
      stateHistory: [...record.stateHistory, { state: newState, timestamp: new Date(), reason, changedBy: null }],
    });
  }

  /**
   * Update record
   */
  private updateRecord(executionId: string, updates: Partial<ExecutionRecord>): void {
    const record = this.executions.get(executionId);
    if (!record) return;

    this.executions.set(executionId, { ...record, ...updates });
  }

  /**
   * Update timing
   */
  private updateTiming(record: ExecutionRecord, endState: ExecutionState): ExecutionTiming {
    const now = new Date();
    const timing = { ...record.timing };

    switch (endState) {
      case 'completed':
        timing.completedAt = now;
        break;
      case 'failed':
        timing.failedAt = now;
        break;
      case 'cancelled':
        break;
    }

    timing.totalDurationMs = now.getTime() - timing.createdAt.getTime();
    timing.queueDurationMs = (timing.startedAt?.getTime() ?? now.getTime()) - timing.createdAt.getTime();
    timing.allocationDurationMs = (timing.allocatedAt?.getTime() ?? now.getTime()) - (timing.startedAt?.getTime() ?? timing.createdAt.getTime());
    timing.preparationDurationMs = (timing.preparedAt?.getTime() ?? now.getTime()) - (timing.allocatedAt?.getTime() ?? timing.createdAt.getTime());
    timing.executionDurationMs = (timing.executingAt?.getTime() ?? now.getTime()) - (timing.preparedAt?.getTime() ?? timing.createdAt.getTime());
    timing.uploadDurationMs = (timing.uploadingAt?.getTime() ?? now.getTime()) - (timing.executingAt?.getTime() ?? timing.createdAt.getTime());
    timing.validationDurationMs = (timing.validatingAt?.getTime() ?? now.getTime()) - (timing.uploadingAt?.getTime() ?? timing.createdAt.getTime());

    this.updateRecord(record.executionId, { timing });
    return timing;
  }

  /**
   * Handle failure
   */
  private handleFailure(executionId: string, error: ExecutionError): ExecutionResult {
    const record = this.executions.get(executionId);
    if (!record) {
      return {
        success: false,
        executionId,
        outputFile: null,
        timing: this.createEmptyTiming(),
        error,
      };
    }

    // Release worker
    this.workerCoordinator.releaseWorker(executionId);

    // Release resources
    this.resourceManager.release(executionId);

    // Cancel timeouts
    this.timeoutManager.cancelAllTimeouts(executionId);

    // Transition state
    this.transitionState(executionId, 'failed', error.message);

    // Update record
    this.updateRecord(executionId, { error, failedAt: new Date() });

    // Update timing
    const timing = this.updateTiming(record, 'failed');

    // Record metrics
    this.metricsManager.recordExecutionEnd(executionId);
    this.metricsManager.recordStateChange('failed');

    // Mark progress as failed
    this.progressTracker.markFailed(executionId);

    // Emit event
    this.eventEmitter.emit(createExecutionFailedEvent(executionId, record.jobId, error.message));

    // Log
    this.logger.logExecutionEnd(executionId, record.jobId, false, timing.totalDurationMs);

    return {
      success: false,
      executionId,
      outputFile: null,
      timing,
      error,
    };
  }

  /**
   * Handle timeout
   */
  private handleTimeout(executionId: string, timeoutType: string): void {
    const record = this.executions.get(executionId);
    if (!record) return;

    const error: ExecutionError = {
      type: 'timeout',
      message: `Execution timed out: ${timeoutType}`,
      code: 'TIMEOUT',
      stack: null,
      timestamp: new Date(),
      workerId: record.workerId,
      engineId: record.engineId,
    };

    this.handleFailure(executionId, error);
    this.eventEmitter.emit(createTimeoutOccurredEvent(executionId, record.jobId, timeoutType));
  }

  /**
   * Handle cancellation
   */
  private handleCancellation(executionId: string, reason: string): ExecutionResult {
    const record = this.executions.get(executionId);
    if (!record) {
      return {
        success: false,
        executionId,
        outputFile: null,
        timing: this.createEmptyTiming(),
        error: { type: 'cancellation', message: reason, code: 'CANCELLED', stack: null, timestamp: new Date(), workerId: null, engineId: null },
      };
    }

    return {
      success: false,
      executionId,
      outputFile: null,
      timing: record.timing,
      error: { type: 'cancellation', message: reason, code: 'CANCELLED', stack: null, timestamp: new Date(), workerId: record.workerId, engineId: record.engineId },
    };
  }

  /**
   * Simulate execution
   */
  private async simulateExecution(_executionId: string): Promise<void> {
    // In real implementation, this would call the worker
    await new Promise(resolve => setTimeout(resolve, 100));
  }

  /**
   * Create empty timing
   */
  private createEmptyTiming(): ExecutionTiming {
    const now = new Date();
    return {
      createdAt: now,
      queuedAt: null,
      startedAt: null,
      allocatedAt: null,
      preparedAt: null,
      executingAt: null,
      uploadingAt: null,
      validatingAt: null,
      completedAt: null,
      failedAt: null,
      totalDurationMs: 0,
      queueDurationMs: 0,
      allocationDurationMs: 0,
      preparationDurationMs: 0,
      executionDurationMs: 0,
      uploadDurationMs: 0,
      validationDurationMs: 0,
    };
  }
}
