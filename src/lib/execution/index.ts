/**
 * Execution Module
 *
 * Enterprise Execution Manager for orchestrating job execution.
 */

// ── Types ───────────────────────────────────────────────────────

export type {
  ExecutionState,
  ExecutionPriority,
  ExecutionFailureType,
  RetryStrategy,
  ExecutionContext as IExecutionContext,
  ExecutionFileInfo,
  StorageReferences,
  CancellationToken,
  ExecutionRecord,
  ExecutionError,
  ExecutionProgress,
  ResourceAllocation,
  ExecutionTiming,
  RetryEntry,
  StateEntry,
  StartExecutionRequest,
  ExecutionResult,
  WorkerReservationRequest,
  WorkerReservationResult,
  WorkerInfo,
  ProgressUpdate,
  TimeoutConfiguration,
  TimeoutEntry,
  ExecutionMetrics,
  ExecutionEventType,
  ExecutionEvent,
  ExecutionConfiguration,
} from './ExecutionTypes';

export {
  getPriorityWeight,
  compareExecutionPriority,
  isTerminalState,
  isActiveState,
  canPauseFromState,
  canResumeFromState,
  canCancelFromState,
  canRetryFromState,
  getStateLabel,
  getFailureTypeLabel,
} from './ExecutionTypes';

// ── Context ─────────────────────────────────────────────────────

export { ExecutionContext, createExecutionContext } from './ExecutionContext';

// ── Lifecycle ───────────────────────────────────────────────────

export { ExecutionLifecycle } from './ExecutionLifecycle';

// ── Coordinator ─────────────────────────────────────────────────

export { ExecutionCoordinator } from './ExecutionCoordinator';

// ── Worker Coordinator ──────────────────────────────────────────

export { WorkerCoordinator } from './WorkerCoordinator';

// ── Progress Tracker ────────────────────────────────────────────

export { ProgressTracker } from './ProgressTracker';

// ── Retry Coordinator ───────────────────────────────────────────

export { RetryCoordinator } from './RetryCoordinator';

// ── Resource Manager ────────────────────────────────────────────

export { ResourceManager } from './ResourceManager';

// ── Cancellation Manager ────────────────────────────────────────

export { CancellationManager } from './CancellationManager';

// ── Timeout Manager ─────────────────────────────────────────────

export { TimeoutManager } from './TimeoutManager';

// ── Events ──────────────────────────────────────────────────────

export type { ExecutionEventListener } from './ExecutionEvents';

export {
  ExecutionEventEmitter,
  createExecutionCreatedEvent,
  createExecutionStartedEvent,
  createWorkerAllocatedEvent,
  createWorkerReleasedEvent,
  createExecutionPausedEvent,
  createExecutionResumedEvent,
  createExecutionCompletedEvent,
  createExecutionFailedEvent,
  createExecutionCancelledEvent,
  createExecutionRetriedEvent,
  createValidationStartedEvent,
  createValidationCompletedEvent,
  createTimeoutOccurredEvent,
  createErrorOccurredEvent,
  formatExecutionEvent,
} from './ExecutionEvents';

// ── Logger ──────────────────────────────────────────────────────

export type { LogLevel, AuditAction, AuditEntry } from './ExecutionLogger';

export { ExecutionLogger } from './ExecutionLogger';

// ── Metrics ─────────────────────────────────────────────────────

export { ExecutionMetricsManager } from './ExecutionMetrics';

// ── Manager ─────────────────────────────────────────────────────

export {
  ExecutionManager,
  createExecutionManager,
  getDefaultExecutionConfiguration,
} from './ExecutionManager';
