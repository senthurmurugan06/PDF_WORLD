/**
 * Queue Types
 *
 * Core type definitions for the Job Queue Manager.
 */

import type {
  SupportedOperation,
  EngineRegistration,
} from '../engineCapabilityRegistry/RegistryTypes';
import type { InputFile, OutputFormat } from '../conversionPipeline/PipelineTypes';

// ── Job States ──────────────────────────────────────────────────

export type JobState =
  | 'created'
  | 'queued'
  | 'waiting'
  | 'scheduled'
  | 'ready'
  | 'assigned'
  | 'processing'
  | 'completed'
  | 'failed'
  | 'retrying'
  | 'cancelled'
  | 'timed_out'
  | 'dead_letter';

// ── Job Priority ────────────────────────────────────────────────

export type JobPriority = 'low' | 'normal' | 'high' | 'urgent' | 'system';

// ── Queue Names ─────────────────────────────────────────────────

export type QueueName =
  | 'main'
  | 'priority'
  | 'retry'
  | 'delayed'
  | 'scheduled'
  | 'dead_letter'
  | 'cancelled'
  | 'completed';

// ── Queue Job ───────────────────────────────────────────────────

export interface QueueJob {
  readonly jobId: string;
  readonly userId: string;
  readonly sessionId: string;
  readonly operation: SupportedOperation;
  readonly inputFile: InputFile;
  readonly outputFormat: OutputFormat;
  readonly priority: JobPriority;
  readonly queueName: QueueName;
  readonly status: JobState;
  readonly retryCount: number;
  readonly maxRetries: number;
  readonly scheduledTime: Date | null;
  readonly createdAt: Date;
  readonly queuedAt: Date | null;
  readonly startedAt: Date | null;
  readonly completedAt: Date | null;
  readonly failureReason: string | null;
  readonly selectedEngine: EngineRegistration | null;
  readonly estimatedDuration: number;
  readonly reservationToken: string | null;
  readonly metadata: JobMetadata;
  readonly retryHistory: readonly RetryHistoryEntry[];
  readonly stateHistory: readonly StateHistoryEntry[];
}

export interface JobMetadata {
  readonly clientIp?: string;
  readonly userAgent?: string;
  readonly source?: string;
  readonly tags?: readonly string[];
  readonly priority?: number;
}

export interface RetryHistoryEntry {
  readonly attempt: number;
  readonly timestamp: Date;
  readonly reason: string;
  readonly durationMs: number;
}

export interface StateHistoryEntry {
  readonly state: JobState;
  readonly timestamp: Date;
  readonly reason?: string;
}

// ── Queue Configuration ─────────────────────────────────────────

export interface QueueConfiguration {
  readonly name: QueueName;
  readonly displayName: string;
  readonly maxSize: number;
  readonly maxJobs: number;
  readonly defaultPriority: JobPriority;
  readonly FIFO: boolean;
  readonly enabled: boolean;
  readonly description: string;
}

// ── Queue Metrics ───────────────────────────────────────────────

export interface QueueMetrics {
  readonly queueName: QueueName;
  readonly timestamp: Date;
  readonly length: number;
  readonly processingRate: number;
  readonly averageWaitTimeMs: number;
  readonly averageProcessingTimeMs: number;
  readonly retryCount: number;
  readonly failureRate: number;
  readonly dispatchRate: number;
  readonly throughput: number;
}

// ── Queue Statistics ────────────────────────────────────────────

export interface QueueStatistics {
  readonly totalJobs: number;
  readonly queuedJobs: number;
  readonly processingJobs: number;
  readonly completedJobs: number;
  readonly failedJobs: number;
  readonly retryingJobs: number;
  readonly cancelledJobs: number;
  readonly deadLetterJobs: number;
  readonly averageWaitTimeMs: number;
  readonly averageProcessingTimeMs: number;
  readonly throughput: number;
  readonly utilization: number;
}

// ── Queue State ─────────────────────────────────────────────────

export type QueueState = 'active' | 'paused' | 'draining' | 'locked';

// ── Queue Info ──────────────────────────────────────────────────

export interface QueueInfo {
  readonly name: QueueName;
  readonly state: QueueState;
  readonly length: number;
  readonly metrics: QueueMetrics;
  readonly configuration: QueueConfiguration;
}

// ── Dispatch Request ────────────────────────────────────────────

export interface DispatchRequest {
  readonly jobId: string;
  readonly operation: SupportedOperation;
  readonly priority: JobPriority;
  readonly requiredEngine?: string;
  readonly requiredCapabilities?: readonly string[];
  readonly estimatedDurationMs?: number;
}

// ── Dispatch Result ─────────────────────────────────────────────

export interface DispatchResult {
  readonly success: boolean;
  readonly jobId: string;
  readonly workerId: string | null;
  readonly estimatedStartTime: Date;
  readonly estimatedFinishTime: Date;
  readonly queuePosition: number | null;
  readonly reason: string;
}

// ── Retry Configuration ─────────────────────────────────────────

export interface RetryConfiguration {
  readonly maxRetries: number;
  readonly retryDelayMs: number;
  readonly backoffMultiplier: number;
  readonly maxRetryDelayMs: number;
  readonly retryConditions: readonly RetryCondition[];
}

export interface RetryCondition {
  readonly errorCode: string;
  readonly retryable: boolean;
  readonly maxRetries?: number;
}

// ── Dead Letter Entry ───────────────────────────────────────────

export interface DeadLetterEntry {
  readonly job: QueueJob;
  readonly addedAt: Date;
  readonly reason: string;
  readonly originalQueue: QueueName;
  readonly canRetry: boolean;
  readonly canRestore: boolean;
}

// ── Job History Entry ───────────────────────────────────────────

export interface JobHistoryEntry {
  readonly jobId: string;
  readonly action: string;
  readonly fromState: JobState | null;
  readonly toState: JobState;
  readonly timestamp: Date;
  readonly queueName: QueueName;
  readonly reason?: string;
  readonly durationMs?: number;
}

// ── Queue Events ────────────────────────────────────────────────

export type QueueEventType =
  | 'job_queued'
  | 'job_dequeued'
  | 'job_dispatched'
  | 'job_completed'
  | 'job_failed'
  | 'job_retried'
  | 'job_cancelled'
  | 'job_moved_to_dlq'
  | 'job_scheduled'
  | 'job_delayed'
  | 'queue_paused'
  | 'queue_resumed'
  | 'queue_drained'
  | 'queue_purged';

export interface QueueEvent {
  readonly type: QueueEventType;
  readonly jobId: string;
  readonly queueName: QueueName;
  readonly timestamp: Date;
  readonly data?: Record<string, unknown>;
}

export type QueueEventListener = (event: QueueEvent) => void;

// ── Queue Audit Entry ───────────────────────────────────────────

export interface QueueAuditEntry {
  readonly jobId: string;
  readonly action: string;
  readonly queueName: QueueName;
  readonly timestamp: Date;
  readonly fromState: JobState | null;
  readonly toState: JobState;
  readonly durationMs: number;
  readonly outcome: 'success' | 'failure' | 'skipped';
  readonly details?: Record<string, unknown>;
}

// ── Default Configurations ──────────────────────────────────────

export const DEFAULT_QUEUE_CONFIGURATIONS: readonly QueueConfiguration[] = [
  {
    name: 'main',
    displayName: 'Main Queue',
    maxSize: 10000,
    maxJobs: 10000,
    defaultPriority: 'normal',
    FIFO: true,
    enabled: true,
    description: 'Primary job queue for standard processing',
  },
  {
    name: 'priority',
    displayName: 'Priority Queue',
    maxSize: 5000,
    maxJobs: 5000,
    defaultPriority: 'high',
    FIFO: false,
    enabled: true,
    description: 'High priority jobs queue',
  },
  {
    name: 'retry',
    displayName: 'Retry Queue',
    maxSize: 2000,
    maxJobs: 2000,
    defaultPriority: 'normal',
    FIFO: true,
    enabled: true,
    description: 'Jobs waiting for retry',
  },
  {
    name: 'delayed',
    displayName: 'Delayed Queue',
    maxSize: 5000,
    maxJobs: 5000,
    defaultPriority: 'normal',
    FIFO: true,
    enabled: true,
    description: 'Delayed jobs queue',
  },
  {
    name: 'scheduled',
    displayName: 'Scheduled Queue',
    maxSize: 5000,
    maxJobs: 5000,
    defaultPriority: 'normal',
    FIFO: false,
    enabled: true,
    description: 'Scheduled jobs queue',
  },
  {
    name: 'dead_letter',
    displayName: 'Dead Letter Queue',
    maxSize: 1000,
    maxJobs: 1000,
    defaultPriority: 'low',
    FIFO: true,
    enabled: true,
    description: 'Failed jobs requiring manual intervention',
  },
  {
    name: 'cancelled',
    displayName: 'Cancelled Queue',
    maxSize: 5000,
    maxJobs: 5000,
    defaultPriority: 'low',
    FIFO: true,
    enabled: true,
    description: 'Cancelled jobs',
  },
  {
    name: 'completed',
    displayName: 'Completed Queue',
    maxSize: 10000,
    maxJobs: 10000,
    defaultPriority: 'low',
    FIFO: true,
    enabled: true,
    description: 'Completed jobs',
  },
];

export const DEFAULT_RETRY_CONFIGURATION: RetryConfiguration = {
  maxRetries: 3,
  retryDelayMs: 1000,
  backoffMultiplier: 2,
  maxRetryDelayMs: 30000,
  retryConditions: [
    { errorCode: 'WORKER_FAILURE', retryable: true },
    { errorCode: 'ENGINE_FAILURE', retryable: true },
    { errorCode: 'TIMEOUT', retryable: true },
    { errorCode: 'NETWORK_ERROR', retryable: true },
    { errorCode: 'VALIDATION_ERROR', retryable: false },
    { errorCode: 'CORRUPTED_FILE', retryable: false },
    { errorCode: 'UNSUPPORTED_FORMAT', retryable: false },
  ],
};

// ── Job Utilities ───────────────────────────────────────────────

/**
 * Get priority weight for sorting
 */
export function getPriorityWeight(priority: JobPriority): number {
  const weights: Record<JobPriority, number> = {
    system: 5,
    urgent: 4,
    high: 3,
    normal: 2,
    low: 1,
  };
  return weights[priority] ?? 2;
}

/**
 * Compare job priorities
 */
export function compareJobPriority(a: QueueJob, b: QueueJob): number {
  const weightA = getPriorityWeight(a.priority);
  const weightB = getPriorityWeight(b.priority);

  if (weightA !== weightB) {
    return weightB - weightA; // Higher priority first
  }

  // FIFO within same priority
  return a.createdAt.getTime() - b.createdAt.getTime();
}

/**
 * Check if job can be dispatched
 */
export function canDispatchJob(job: QueueJob): boolean {
  return (
    job.status === 'ready' &&
    job.retryCount <= job.maxRetries
  );
}

/**
 * Check if job is terminal
 */
export function isTerminalState(state: JobState): boolean {
  const terminalStates: JobState[] = ['completed', 'failed', 'cancelled', 'dead_letter'];
  return terminalStates.includes(state);
}

/**
 * Check if job is active
 */
export function isActiveState(state: JobState): boolean {
  const activeStates: JobState[] = ['queued', 'waiting', 'scheduled', 'ready', 'assigned', 'processing'];
  return activeStates.includes(state);
}

/**
 * Get job duration
 */
export function getJobDuration(job: QueueJob): number | null {
  if (!job.startedAt) return null;
  const end = job.completedAt ?? new Date();
  return end.getTime() - job.startedAt.getTime();
}

/**
 * Get job wait time
 */
export function getJobWaitTime(job: QueueJob): number | null {
  if (!job.queuedAt) return null;
  const start = job.startedAt ?? new Date();
  return start.getTime() - job.queuedAt.getTime();
}
