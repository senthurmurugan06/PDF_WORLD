/**
 * Conversion Pipeline Module
 *
 * Orchestrates document conversion workflows through a configurable,
 * event-driven, state-machine-based pipeline.
 */

// ── Types ───────────────────────────────────────────────────────

export type {
  PipelineState,
  PipelineStageId,
  JobPriority,
  ConversionJob,
  InputFile,
  OutputFormat,
  WorkerInfo,
  TimeoutConfig,
  ProgressInfo,
  PipelineWarning,
  PipelineError,
  ConversionResult,
  JobMetadata,
  PipelineConfiguration,
  PipelineStageConfig,
  RetryPolicy,
  RetryCondition,
  ValidationRule,
  PipelineStageHandler,
  PipelineStageResult,
  PipelineContext,
  PipelineEventType,
  PipelineEvent,
  PipelineEventListener,
  AuditLogEntry,
  ValidationResult,
  ProgressSnapshot,
  StageHistoryEntry,
} from './PipelineTypes';

export {
  DEFAULT_TIMEOUTS,
  DEFAULT_RETRY_POLICY,
  DEFAULT_STAGES,
  DEFAULT_PIPELINE_CONFIG,
} from './PipelineTypes';

// ── State Machine ───────────────────────────────────────────────

export {
  PipelineStateMachine,
  getValidTransitions,
  getTransitionDescription,
  isTransitionAllowed,
  getStateDiagram,
} from './PipelineStateMachine';

export type { StateTransition } from './PipelineStateMachine';

// ── Pipeline Stages ─────────────────────────────────────────────

export {
  STAGE_DEFINITIONS,
  DEFAULT_STAGE_HANDLERS,
  getStageDefinition,
  getOrderedStages,
  getStageHandler,
  getNextStage,
  getPreviousStage,
  calculateStageProgress,
} from './PipelineStage';

export type { StageDefinition } from './PipelineStage';

// ── Pipeline Configuration ──────────────────────────────────────

export {
  PipelineConfigurationBuilder,
  createStandardConfig,
  createFastConfig,
  createStrictConfig,
  validateConfig,
  getEnabledStages,
  getRequiredStages,
  getStageConfig,
  mergeConfigs,
} from './PipelineConfiguration';

// ── Pipeline Context ────────────────────────────────────────────

export {
  PipelineContextBuilder,
  getStageOutput,
  isStageCompleted,
  hasStageFailed,
  getAllWarnings,
  getAllErrors,
  getTotalExecutionTime,
  getCompletedStagesCount,
  isAborted,
  createContextFromJob,
  enrichContext,
} from './PipelineContext';

// ── Job Manager ─────────────────────────────────────────────────

export {
  JobManager,
  InMemoryJobStorage,
  createInputFile,
  getJobDuration,
  getJobProgress,
  isJobActive,
  sortByPriority,
} from './JobManager';

export type { JobStorage, JobFilters } from './JobManager';

// ── Progress Tracker ────────────────────────────────────────────

export {
  ProgressTracker,
  formatProgress,
  formatDuration,
  calculateETA,
  getStageWeight,
  getWeightedProgress,
} from './ProgressTracker';

// ── Retry Manager ───────────────────────────────────────────────

export {
  RetryManager,
  createRetryError,
  getRetrySummary,
  formatRetryDelay,
} from './RetryManager';

export type { RetryState } from './RetryManager';

// ── Timeout Manager ─────────────────────────────────────────────

export {
  TimeoutManager,
  formatTimeout,
  createTimeoutError,
  isTimeoutExceeded,
} from './TimeoutManager';

export type { TimeoutState } from './TimeoutManager';

// ── Event Publisher ─────────────────────────────────────────────

export {
  EventPublisher,
  createJobCreatedEvent,
  createJobQueuedEvent,
  createStageStartedEvent,
  createStageCompletedEvent,
  createStageFailedEvent,
  createJobCompletedEvent,
  createJobFailedEvent,
  createJobCancelledEvent,
  createRetryStartedEvent,
  createProgressUpdatedEvent,
  formatEvent,
} from './EventPublisher';

// ── Audit Logger ────────────────────────────────────────────────

export {
  AuditLogger,
  InMemoryAuditStorage,
  formatAuditEntry,
  generateAuditReport,
} from './AuditLogger';

export type { AuditStorage, AuditFilters } from './AuditLogger';

// ── Pipeline Builder ────────────────────────────────────────────

export {
  PipelineBuilder,
  createStandardPipeline,
  createMinimalPipeline,
  createAnalysisPipeline,
  createConversionPipeline,
} from './PipelineBuilder';

// ── Pipeline Executor ───────────────────────────────────────────

export {
  PipelineExecutor,
  createExecutor,
  executePipeline,
} from './PipelineExecutor';

export type { ExecutionResult } from './PipelineExecutor';

// ── Pipeline Manager ────────────────────────────────────────────

export {
  PipelineManager,
  createPipelineManager,
  convertDocument,
  formatJobStatus,
  getStatusColor,
} from './PipelineManager';
