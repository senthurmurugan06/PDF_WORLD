/**
 * Execution Types
 *
 * Core types and interfaces for the Enterprise Execution Manager.
 */

// ── Execution States ────────────────────────────────────────────

/**
 * Execution state
 */
export type ExecutionState =
  | 'created'
  | 'waiting'
  | 'allocating_worker'
  | 'preparing'
  | 'executing'
  | 'uploading_output'
  | 'validating'
  | 'completed'
  | 'failed'
  | 'retrying'
  | 'paused'
  | 'cancelled'
  | 'timeout';

/**
 * Execution priority
 */
export type ExecutionPriority = 'system' | 'urgent' | 'high' | 'normal' | 'low';

/**
 * Execution failure type
 */
export type ExecutionFailureType =
  | 'worker_crash'
  | 'engine_failure'
  | 'storage_failure'
  | 'validation_failure'
  | 'timeout'
  | 'cancellation'
  | 'network_failure'
  | 'unexpected_exception';

/**
 * Retry strategy
 */
export type RetryStrategy =
  | 'retry_different_worker'
  | 'retry_different_engine'
  | 'retry_same_worker'
  | 'retry_same_engine';

// ── Execution Context ───────────────────────────────────────────

/**
 * Immutable execution context
 */
export interface ExecutionContext {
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
}

/**
 * Execution file info
 */
export interface ExecutionFileInfo {
  readonly fileId: string;
  readonly filename: string;
  readonly mimeType: string;
  readonly size: number;
  readonly storagePath: string;
  readonly hash: string | null;
}

/**
 * Storage references
 */
export interface StorageReferences {
  readonly inputPath: string;
  readonly outputPath: string | null;
  readonly temporaryPath: string | null;
  readonly intermediatePath: string | null;
  readonly cachePath: string | null;
}

/**
 * Cancellation token
 */
export interface CancellationToken {
  readonly isCancelled: boolean;
  readonly reason: string | null;
  readonly cancelledAt: Date | null;
  readonly cancelledBy: string | null;
}

// ── Execution Record ────────────────────────────────────────────

/**
 * Execution record
 */
export interface ExecutionRecord {
  readonly executionId: string;
  readonly jobId: string;
  readonly pipelineId: string | null;
  readonly userId: string;
  readonly sessionId: string;
  readonly state: ExecutionState;
  readonly previousState: ExecutionState | null;
  readonly stateChangedAt: Date;
  readonly workerId: string | null;
  readonly engineId: string | null;
  readonly operation: string;
  readonly priority: ExecutionPriority;
  readonly retryCount: number;
  readonly maxRetries: number;
  readonly timeoutMs: number;
  readonly createdAt: Date;
  readonly startedAt: Date | null;
  readonly completedAt: Date | null;
  readonly failedAt: Date | null;
  readonly pausedAt: Date | null;
  readonly resumedAt: Date | null;
  readonly cancelledAt: Date | null;
  readonly error: ExecutionError | null;
  readonly progress: ExecutionProgress;
  readonly resources: ResourceAllocation;
  readonly timing: ExecutionTiming;
  readonly retryHistory: ReadonlyArray<RetryEntry>;
  readonly stateHistory: ReadonlyArray<StateEntry>;
}

/**
 * Execution error
 */
export interface ExecutionError {
  readonly type: ExecutionFailureType;
  readonly message: string;
  readonly code: string | null;
  readonly stack: string | null;
  readonly timestamp: Date;
  readonly workerId: string | null;
  readonly engineId: string | null;
}

/**
 * Execution progress
 */
export interface ExecutionProgress {
  readonly overall: number;
  readonly stage: number;
  readonly stageName: string;
  readonly currentWorker: string | null;
  readonly currentEngine: string | null;
  readonly elapsedTime: number;
  readonly estimatedRemainingTime: number | null;
  readonly bytesProcessed: number;
  readonly totalBytes: number;
}

/**
 * Resource allocation
 */
export interface ResourceAllocation {
  readonly workerId: string | null;
  readonly cpuReserved: boolean;
  readonly memoryReserved: boolean;
  readonly memoryReservedBytes: number;
  readonly timeoutMs: number;
  temporaryResources: string[];
}

/**
 * Execution timing
 */
export interface ExecutionTiming {
  readonly createdAt: Date;
  readonly queuedAt: Date | null;
  readonly startedAt: Date | null;
  readonly allocatedAt: Date | null;
  readonly preparedAt: Date | null;
  readonly executingAt: Date | null;
  readonly uploadingAt: Date | null;
  readonly validatingAt: Date | null;
  readonly completedAt: Date | null;
  readonly failedAt: Date | null;
  readonly totalDurationMs: number;
  readonly queueDurationMs: number;
  readonly allocationDurationMs: number;
  readonly preparationDurationMs: number;
  readonly executionDurationMs: number;
  readonly uploadDurationMs: number;
  readonly validationDurationMs: number;
}

/**
 * Retry entry
 */
export interface RetryEntry {
  readonly retryCount: number;
  readonly strategy: RetryStrategy;
  readonly reason: string;
  readonly timestamp: Date;
  readonly workerId: string | null;
  readonly engineId: string | null;
}

/**
 * State entry
 */
export interface StateEntry {
  readonly state: ExecutionState;
  readonly timestamp: Date;
  readonly reason: string | null;
  readonly changedBy: string | null;
}

// ── Execution Request ───────────────────────────────────────────

/**
 * Start execution request
 */
export interface StartExecutionRequest {
  readonly jobId: string;
  readonly pipelineId: string | null;
  readonly userId: string;
  readonly sessionId: string;
  readonly operation: string;
  readonly inputFile: ExecutionFileInfo;
  readonly outputFormat: string;
  readonly priority?: ExecutionPriority;
  readonly maxRetries?: number;
  readonly timeoutMs?: number;
  readonly pipelineMetadata?: Record<string, unknown>;
}

/**
 * Execution result
 */
export interface ExecutionResult {
  readonly success: boolean;
  readonly executionId: string;
  readonly outputFile: ExecutionFileInfo | null;
  readonly timing: ExecutionTiming;
  readonly error: ExecutionError | null;
}

// ── Worker Coordination ─────────────────────────────────────────

/**
 * Worker reservation request
 */
export interface WorkerReservationRequest {
  readonly executionId: string;
  readonly jobId: string;
  readonly operation: string;
  readonly requiredCapabilities: ReadonlyArray<string>;
  readonly timeoutMs: number;
  readonly priority: ExecutionPriority;
}

/**
 * Worker reservation result
 */
export interface WorkerReservationResult {
  readonly success: boolean;
  readonly workerId: string | null;
  readonly workerInfo: WorkerInfo | null;
  readonly error: string | null;
}

/**
 * Worker info
 */
export interface WorkerInfo {
  readonly workerId: string;
  readonly workerType: string;
  readonly status: string;
  readonly capabilities: ReadonlyArray<string>;
  readonly currentLoad: number;
  readonly maxLoad: number;
}

// ── Progress ────────────────────────────────────────────────────

/**
 * Progress update
 */
export interface ProgressUpdate {
  readonly executionId: string;
  readonly overall: number;
  readonly stage: number;
  readonly stageName: string;
  readonly bytesProcessed: number;
  readonly totalBytes: number;
  readonly estimatedRemainingTime: number | null;
}

// ── Timeout ─────────────────────────────────────────────────────

/**
 * Timeout configuration
 */
export interface TimeoutConfiguration {
  readonly workerTimeoutMs: number;
  readonly executionTimeoutMs: number;
  readonly stageTimeoutMs: number;
  readonly storageTimeoutMs: number;
  readonly validationTimeoutMs: number;
}

/**
 * Timeout entry
 */
export interface TimeoutEntry {
  readonly executionId: string;
  readonly timeoutType: string;
  readonly timeoutMs: number;
  readonly startedAt: Date;
  readonly expiresAt: Date;
}

// ── Metrics ─────────────────────────────────────────────────────

/**
 * Execution metrics
 */
export interface ExecutionMetrics {
  readonly timestamp: Date;
  readonly totalExecutions: number;
  readonly activeExecutions: number;
  readonly completedExecutions: number;
  readonly failedExecutions: number;
  readonly cancelledExecutions: number;
  readonly retryingExecutions: number;
  readonly pausedExecutions: number;
  readonly averageExecutionTime: number;
  readonly averageQueueTime: number;
  readonly workerUtilization: number;
  readonly retryRate: number;
  readonly failureRate: number;
  readonly cancellationRate: number;
  readonly successRate: number;
}

// ── Events ──────────────────────────────────────────────────────

/**
 * Execution event type
 */
export type ExecutionEventType =
  | 'execution_created'
  | 'execution_started'
  | 'worker_allocated'
  | 'worker_released'
  | 'execution_paused'
  | 'execution_resumed'
  | 'execution_completed'
  | 'execution_failed'
  | 'execution_cancelled'
  | 'execution_retried'
  | 'validation_started'
  | 'validation_completed'
  | 'progress_updated'
  | 'timeout_occurred'
  | 'error_occurred';

/**
 * Execution event
 */
export interface ExecutionEvent {
  readonly type: ExecutionEventType;
  readonly executionId: string;
  readonly jobId: string;
  readonly timestamp: Date;
  readonly data: Record<string, unknown>;
}

// ── Configuration ───────────────────────────────────────────────

/**
 * Execution configuration
 */
export interface ExecutionConfiguration {
  readonly maxConcurrentExecutions: number;
  readonly defaultTimeoutMs: number;
  readonly maxRetries: number;
  readonly retryBackoffMs: number;
  readonly retryMaxBackoffMs: number;
  readonly heartbeatIntervalMs: number;
  readonly progressUpdateIntervalMs: number;
  readonly cleanupIntervalMs: number;
  readonly timeouts: TimeoutConfiguration;
  readonly resources: {
    readonly defaultMemoryBytes: number;
    readonly maxMemoryBytes: number;
    readonly cpuReservationEnabled: boolean;
  };
}

// ── Utility Functions ───────────────────────────────────────────

/**
 * Get priority weight
 */
export function getPriorityWeight(priority: ExecutionPriority): number {
  const weights: Record<ExecutionPriority, number> = {
    system: 5,
    urgent: 4,
    high: 3,
    normal: 2,
    low: 1,
  };
  return weights[priority];
}

/**
 * Compare execution priorities
 */
export function compareExecutionPriority(a: ExecutionRecord, b: ExecutionRecord): number {
  const weightDiff = getPriorityWeight(b.priority) - getPriorityWeight(a.priority);
  if (weightDiff !== 0) return weightDiff;
  return a.createdAt.getTime() - b.createdAt.getTime();
}

/**
 * Is terminal state
 */
export function isTerminalState(state: ExecutionState): boolean {
  return ['completed', 'failed', 'cancelled', 'timeout'].includes(state);
}

/**
 * Is active state
 */
export function isActiveState(state: ExecutionState): boolean {
  return ['created', 'waiting', 'allocating_worker', 'preparing', 'executing', 'uploading_output', 'validating', 'retrying', 'paused'].includes(state);
}

/**
 * Can pause from state
 */
export function canPauseFromState(state: ExecutionState): boolean {
  return ['executing', 'uploading_output', 'validating'].includes(state);
}

/**
 * Can resume from state
 */
export function canResumeFromState(state: ExecutionState): boolean {
  return state === 'paused';
}

/**
 * Can cancel from state
 */
export function canCancelFromState(state: ExecutionState): boolean {
  return !isTerminalState(state) && state !== 'cancelled';
}

/**
 * Can retry from state
 */
export function canRetryFromState(state: ExecutionState): boolean {
  return ['failed', 'timeout'].includes(state);
}

/**
 * Get state label
 */
export function getStateLabel(state: ExecutionState): string {
  const labels: Record<ExecutionState, string> = {
    created: 'Created',
    waiting: 'Waiting',
    allocating_worker: 'Allocating Worker',
    preparing: 'Preparing',
    executing: 'Executing',
    uploading_output: 'Uploading Output',
    validating: 'Validating',
    completed: 'Completed',
    failed: 'Failed',
    retrying: 'Retrying',
    paused: 'Paused',
    cancelled: 'Cancelled',
    timeout: 'Timeout',
  };
  return labels[state];
}

/**
 * Get failure type label
 */
export function getFailureTypeLabel(type: ExecutionFailureType): string {
  const labels: Record<ExecutionFailureType, string> = {
    worker_crash: 'Worker Crash',
    engine_failure: 'Engine Failure',
    storage_failure: 'Storage Failure',
    validation_failure: 'Validation Failure',
    timeout: 'Timeout',
    cancellation: 'Cancellation',
    network_failure: 'Network Failure',
    unexpected_exception: 'Unexpected Exception',
  };
  return labels[type];
}
