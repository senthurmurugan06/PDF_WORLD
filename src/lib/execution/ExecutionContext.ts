/**
 * Execution Context
 *
 * Immutable execution context for tracking execution state.
 */

import type {
  ExecutionContext as IExecutionContext,
  ExecutionFileInfo,
  StorageReferences,
  CancellationToken,
  ExecutionPriority,
} from './ExecutionTypes';

// ── Execution Context ───────────────────────────────────────────

export class ExecutionContext implements IExecutionContext {
  readonly executionId: string;
  readonly jobId: string;
  readonly pipelineId: string | null;
  readonly userId: string;
  readonly sessionId: string;
  readonly workerId: string | null;
  readonly engineId: string | null;
  readonly operation: string;
  readonly inputFile: ExecutionFileInfo;
  readonly outputFile: ExecutionFileInfo | null;
  readonly storageReferences: StorageReferences;
  readonly pipelineMetadata: Record<string, unknown>;
  readonly cancellationToken: CancellationToken;
  readonly traceId: string;
  readonly correlationId: string;
  readonly executionStartTime: Date;
  readonly priority: ExecutionPriority;
  readonly retryCount: number;
  readonly maxRetries: number;
  readonly timeoutMs: number;

  private constructor(params: {
    executionId: string;
    jobId: string;
    pipelineId: string | null;
    userId: string;
    sessionId: string;
    workerId: string | null;
    engineId: string | null;
    operation: string;
    inputFile: ExecutionFileInfo;
    outputFile: ExecutionFileInfo | null;
    storageReferences: StorageReferences;
    pipelineMetadata: Record<string, unknown>;
    cancellationToken: CancellationToken;
    traceId: string;
    correlationId: string;
    executionStartTime: Date;
    priority: ExecutionPriority;
    retryCount: number;
    maxRetries: number;
    timeoutMs: number;
  }) {
    this.executionId = params.executionId;
    this.jobId = params.jobId;
    this.pipelineId = params.pipelineId;
    this.userId = params.userId;
    this.sessionId = params.sessionId;
    this.workerId = params.workerId;
    this.engineId = params.engineId;
    this.operation = params.operation;
    this.inputFile = params.inputFile;
    this.outputFile = params.outputFile;
    this.storageReferences = params.storageReferences;
    this.pipelineMetadata = params.pipelineMetadata;
    this.cancellationToken = params.cancellationToken;
    this.traceId = params.traceId;
    this.correlationId = params.correlationId;
    this.executionStartTime = params.executionStartTime;
    this.priority = params.priority;
    this.retryCount = params.retryCount;
    this.maxRetries = params.maxRetries;
    this.timeoutMs = params.timeoutMs;
  }

  /**
   * Create execution context
   */
  static create(params: {
    jobId: string;
    pipelineId?: string | null;
    userId: string;
    sessionId: string;
    operation: string;
    inputFile: ExecutionFileInfo;
    outputFormat: string;
    priority?: ExecutionPriority;
    maxRetries?: number;
    timeoutMs?: number;
    pipelineMetadata?: Record<string, unknown>;
  }): ExecutionContext {
    const now = new Date();
    const executionId = `exec-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
    const traceId = `trace-${executionId}`;
    const correlationId = `corr-${executionId}`;

    return new ExecutionContext({
      executionId,
      jobId: params.jobId,
      pipelineId: params.pipelineId ?? null,
      userId: params.userId,
      sessionId: params.sessionId,
      workerId: null,
      engineId: null,
      operation: params.operation,
      inputFile: params.inputFile,
      outputFile: null,
      storageReferences: {
        inputPath: params.inputFile.storagePath,
        outputPath: null,
        temporaryPath: null,
        intermediatePath: null,
        cachePath: null,
      },
      pipelineMetadata: params.pipelineMetadata ?? {},
      cancellationToken: {
        isCancelled: false,
        reason: null,
        cancelledAt: null,
        cancelledBy: null,
      },
      traceId,
      correlationId,
      executionStartTime: now,
      priority: params.priority ?? 'normal',
      retryCount: 0,
      maxRetries: params.maxRetries ?? 3,
      timeoutMs: params.timeoutMs ?? 300000, // 5 minutes default
    });
  }

  /**
   * Create from existing context with updates
   */
  withUpdates(updates: Partial<IExecutionContext>): ExecutionContext {
    return new ExecutionContext({
      executionId: updates.executionId ?? this.executionId,
      jobId: updates.jobId ?? this.jobId,
      pipelineId: updates.pipelineId ?? this.pipelineId,
      userId: updates.userId ?? this.userId,
      sessionId: updates.sessionId ?? this.sessionId,
      workerId: updates.workerId ?? this.workerId,
      engineId: updates.engineId ?? this.engineId,
      operation: updates.operation ?? this.operation,
      inputFile: updates.inputFile ?? this.inputFile,
      outputFile: updates.outputFile ?? this.outputFile,
      storageReferences: updates.storageReferences ?? this.storageReferences,
      pipelineMetadata: updates.pipelineMetadata ?? this.pipelineMetadata,
      cancellationToken: updates.cancellationToken ?? this.cancellationToken,
      traceId: updates.traceId ?? this.traceId,
      correlationId: updates.correlationId ?? this.correlationId,
      executionStartTime: updates.executionStartTime ?? this.executionStartTime,
      priority: updates.priority ?? this.priority,
      retryCount: updates.retryCount ?? this.retryCount,
      maxRetries: updates.maxRetries ?? this.maxRetries,
      timeoutMs: updates.timeoutMs ?? this.timeoutMs,
    });
  }

  /**
   * Assign worker
   */
  withWorker(workerId: string, engineId: string): ExecutionContext {
    return this.withUpdates({ workerId, engineId });
  }

  /**
   * Set output file
   */
  withOutputFile(outputFile: ExecutionFileInfo): ExecutionContext {
    return this.withUpdates({ outputFile });
  }

  /**
   * Update storage references
   */
  withStorageReferences(references: Partial<StorageReferences>): ExecutionContext {
    return this.withUpdates({
      storageReferences: { ...this.storageReferences, ...references },
    });
  }

  /**
   * Cancel execution
   */
  withCancellation(reason: string, cancelledBy: string): ExecutionContext {
    return this.withUpdates({
      cancellationToken: {
        isCancelled: true,
        reason,
        cancelledAt: new Date(),
        cancelledBy,
      },
    });
  }

  /**
   * Increment retry count
   */
  withRetry(): ExecutionContext {
    return this.withUpdates({
      retryCount: this.retryCount + 1,
    });
  }

  /**
   * Check if cancelled
   */
  isCancelled(): boolean {
    return this.cancellationToken.isCancelled;
  }

  /**
   * Check if has retries left
   */
  hasRetriesLeft(): boolean {
    return this.retryCount < this.maxRetries;
  }

  /**
   * Check if timed out
   */
  isTimedOut(): boolean {
    const elapsed = Date.now() - this.executionStartTime.getTime();
    return elapsed > this.timeoutMs;
  }

  /**
   * Get elapsed time
   */
  getElapsedTime(): number {
    return Date.now() - this.executionStartTime.getTime();
  }

  /**
   * Get remaining time
   */
  getRemainingTime(): number {
    return Math.max(0, this.timeoutMs - this.getElapsedTime());
  }

  /**
   * To plain object
   */
  toObject(): IExecutionContext {
    return {
      executionId: this.executionId,
      jobId: this.jobId,
      pipelineId: this.pipelineId,
      userId: this.userId,
      sessionId: this.sessionId,
      workerId: this.workerId,
      engineId: this.engineId,
      operation: this.operation,
      inputFile: this.inputFile,
      outputFile: this.outputFile,
      storageReferences: this.storageReferences,
      pipelineMetadata: this.pipelineMetadata,
      cancellationToken: this.cancellationToken,
      traceId: this.traceId,
      correlationId: this.correlationId,
      executionStartTime: this.executionStartTime,
      priority: this.priority,
      retryCount: this.retryCount,
      maxRetries: this.maxRetries,
      timeoutMs: this.timeoutMs,
    };
  }
}

// ── Factory Function ────────────────────────────────────────────

/**
 * Create execution context
 */
export function createExecutionContext(params: {
  jobId: string;
  pipelineId?: string | null;
  userId: string;
  sessionId: string;
  operation: string;
  inputFile: ExecutionFileInfo;
  outputFormat: string;
  priority?: ExecutionPriority;
  maxRetries?: number;
  timeoutMs?: number;
  pipelineMetadata?: Record<string, unknown>;
}): ExecutionContext {
  return ExecutionContext.create(params);
}
