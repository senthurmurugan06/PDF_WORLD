/**
 * Job Queue Module
 *
 * Manages job queues, scheduling, prioritization, retries, and dead letter queues.
 */

// ── Types ───────────────────────────────────────────────────────

export type {
  JobState,
  JobPriority,
  QueueName,
  QueueJob,
  JobMetadata,
  RetryHistoryEntry,
  StateHistoryEntry,
  QueueConfiguration,
  QueueMetrics,
  QueueStatistics,
  QueueState,
  QueueInfo,
  DispatchRequest,
  DispatchResult,
  RetryConfiguration,
  RetryCondition,
  DeadLetterEntry,
  JobHistoryEntry,
  QueueEventType,
  QueueEvent,
  QueueEventListener,
  QueueAuditEntry,
} from './QueueTypes';

export {
  DEFAULT_QUEUE_CONFIGURATIONS,
  DEFAULT_RETRY_CONFIGURATION,
  getPriorityWeight,
  compareJobPriority,
  canDispatchJob,
  isTerminalState,
  isActiveState,
  getJobDuration,
  getJobWaitTime,
} from './QueueTypes';

// ── Queue Registry ──────────────────────────────────────────────

export {
  QueueRegistry,
  InMemoryQueueStorage,
  createQueueJob,
} from './QueueRegistry';

export type { QueueStorage, JobFilters } from './QueueRegistry';

// ── Queue Scheduler ─────────────────────────────────────────────

export {
  QueueScheduler,
  createScheduler,
  calculateBackoff,
  formatScheduleTime,
  parseScheduleTime,
} from './QueueScheduler';

export type { ScheduleEntry } from './QueueScheduler';

// ── Queue Dispatcher ────────────────────────────────────────────

export {
  QueueDispatcher,
  createDispatcher,
  isDispatchAllowed,
  sortJobsForDispatch,
} from './QueueDispatcher';

export type { DispatcherConfiguration } from './QueueDispatcher';

// ── Retry Manager ───────────────────────────────────────────────

export {
  RetryManager,
  createRetryManager,
  formatRetryDelay,
  getRetryStatusColor,
} from './RetryManager';

// ── Dead Letter Manager ─────────────────────────────────────────

export {
  DeadLetterManager,
  createDeadLetterManager,
  getDLQStatusColor,
  formatDLQEntry,
} from './DeadLetterManager';

// ── Queue Persistence ───────────────────────────────────────────

export {
  QueuePersistence,
  InMemoryPersistenceStorage,
  createPersistence,
  formatPersistenceStats,
} from './QueuePersistence';

export type { PersistenceStorage } from './QueuePersistence';

// ── Queue Metrics ───────────────────────────────────────────────

export {
  QueueMetricsManager,
  createMetricsManager,
  formatMetrics,
  formatStatistics,
} from './QueueMetrics';

// ── Queue Monitor ───────────────────────────────────────────────

export {
  QueueMonitor,
  createMonitor,
  getAlertLevelColor,
  formatAlert,
} from './QueueMonitor';

export type { AlertLevel, QueueAlert } from './QueueMonitor';

// ── Queue Events ────────────────────────────────────────────────

export {
  QueueEventEmitter,
  createJobQueuedEvent,
  createJobDequeuedEvent,
  createJobDispatchedEvent,
  createJobCompletedEvent,
  createJobFailedEvent,
  createJobRetriedEvent,
  createJobCancelledEvent,
  createJobMovedToDLQEvent,
  createQueuePausedEvent,
  createQueueResumedEvent,
  createQueueDrainedEvent,
  createQueuePurgedEvent,
  formatQueueEvent,
} from './QueueEvents';

// ── Queue Logger ────────────────────────────────────────────────

export {
  QueueLogger,
  createQueueLogger,
  formatAuditEntry,
  generateAuditReport,
} from './QueueLogger';

// ── Job Queue Manager ───────────────────────────────────────────

export {
  JobQueueManager,
  createJobQueueManager,
  getDefaultQueueConfigurations,
} from './JobQueueManager';
