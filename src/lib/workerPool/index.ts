/**
 * Worker Pool Module
 *
 * Manages worker resources for document processing operations.
 */

// ── Types ───────────────────────────────────────────────────────

export type {
  WorkerState,
  WorkerType,
  LoadBalancingStrategy,
  WorkerInfo,
  WorkerMetadata,
  WorkerRegistration,
  WorkerHeartbeat,
  WorkerAllocationRequest,
  WorkerAllocationResult,
  WorkerReservation,
  WorkerMetrics,
  WorkerHealth,
  HealthIssue,
  ScalingPolicy,
  ScalingAction,
  WorkerPoolConfiguration,
  WorkerPoolStatistics,
  WorkerEventType,
  WorkerEvent,
  WorkerEventListener,
  WorkerAuditEntry,
  LoadBalancerConfig,
  AffinityRule,
} from './WorkerTypes';

export {
  DEFAULT_WORKER_POOL_CONFIG,
  getWorkerStateName,
  getWorkerTypeName,
  canAcceptJobs,
  isWorkerAvailable,
  calculateWorkerPriority,
} from './WorkerTypes';

// ── Worker Registry ─────────────────────────────────────────────

export {
  WorkerRegistry,
  InMemoryWorkerStorage,
  createWorkerRegistration,
} from './WorkerRegistry';

export type { WorkerStorage, WorkerFilters } from './WorkerRegistry';

// ── Worker Allocator ────────────────────────────────────────────

export {
  WorkerAllocator,
  createAllocator,
} from './WorkerAllocator';

// ── Worker Scheduler ────────────────────────────────────────────

export {
  WorkerScheduler,
  createScheduler,
  estimateJobDuration,
} from './WorkerScheduler';

export type { JobQueueItem, ExecutionPlan } from './WorkerScheduler';

// ── Worker Health Manager ───────────────────────────────────────

export {
  WorkerHealthManager,
  getHealthStatusColor,
  formatHealthScore,
} from './WorkerHealthManager';

// ── Worker Lifecycle Manager ────────────────────────────────────

export {
  WorkerLifecycleManager,
  getLifecycleStateName,
  isTerminalState,
  isActiveState,
  canTransition,
} from './WorkerLifecycleManager';

// ── Worker Monitor ──────────────────────────────────────────────

export {
  WorkerMonitor,
  formatUtilization,
  formatUptime,
} from './WorkerMonitor';

// ── Worker Scaler ───────────────────────────────────────────────

export {
  WorkerScaler,
  formatScalingAction,
  getScalingStatusColor,
} from './WorkerScaler';

// ── Worker Recovery Manager ─────────────────────────────────────

export {
  WorkerRecoveryManager,
  getRecoveryStatusColor,
  formatRecoveryAttempt,
} from './WorkerRecoveryManager';

// ── Load Balancer ───────────────────────────────────────────────

export {
  LoadBalancer,
  createLoadBalancer,
  createWeightedLoadBalancer,
} from './LoadBalancer';

// ── Heartbeat Service ───────────────────────────────────────────

export {
  HeartbeatService,
  createHeartbeatFromWorker,
  formatHeartbeatAge,
  isHeartbeatStale,
} from './HeartbeatService';

// ── Worker Metrics ──────────────────────────────────────────────

export {
  WorkerMetricsManager,
  formatMetrics,
  formatDuration,
} from './WorkerMetrics';

// ── Worker Events ───────────────────────────────────────────────

export {
  WorkerEventEmitter,
  createWorkerRegisteredEvent,
  createWorkerRemovedEvent,
  createWorkerHeartbeatEvent,
  createWorkerAssignedEvent,
  createWorkerReleasedEvent,
  createWorkerFailedEvent,
  createWorkerRecoveredEvent,
  createWorkerRestartedEvent,
  createWorkerDrainedEvent,
  createScalingStartedEvent,
  createScalingCompletedEvent,
  createHealthChangedEvent,
  formatWorkerEvent,
} from './WorkerEvents';

// ── Worker Logger ───────────────────────────────────────────────

export {
  WorkerLogger,
  createWorkerLogger,
  formatAuditEntry,
  generateAuditReport,
} from './WorkerLogger';

// ── Worker Pool Manager ─────────────────────────────────────────

export {
  WorkerPoolManager,
  createWorkerPoolManager,
  getDefaultConfiguration,
} from './WorkerPoolManager';
