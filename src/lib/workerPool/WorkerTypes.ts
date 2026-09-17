/**
 * Worker Types
 *
 * Core type definitions for the Worker Pool Manager.
 */

import type {
  SupportedOperation,
} from '../engineCapabilityRegistry/RegistryTypes';
export type {
  SupportedOperation,
};

// ── Worker States ───────────────────────────────────────────────

export type WorkerState =
  | 'registering'
  | 'idle'
  | 'busy'
  | 'paused'
  | 'draining'
  | 'unhealthy'
  | 'failed'
  | 'restarting'
  | 'stopped'
  | 'shutdown';

// ── Worker Types ────────────────────────────────────────────────

export type WorkerType =
  | 'word'
  | 'excel'
  | 'powerpoint'
  | 'pdf'
  | 'ocr'
  | 'image'
  | 'ai'
  | 'translation'
  | 'markdown'
  | 'security'
  | 'comparison'
  | 'compression'
  | 'general';

// ── Load Balancing Strategy ─────────────────────────────────────

export type LoadBalancingStrategy =
  | 'least_loaded'
  | 'round_robin'
  | 'weighted_round_robin'
  | 'least_busy'
  | 'fastest_worker'
  | 'capability_optimized'
  | 'priority_based';

// ── Worker Info ─────────────────────────────────────────────────

export interface WorkerInfo {
  readonly workerId: string;
  readonly workerName: string;
  readonly workerType: WorkerType;
  readonly engine: string;
  readonly status: WorkerState;
  readonly currentJobId: string | null;
  readonly maxConcurrentJobs: number;
  readonly currentLoad: number; // 0-100
  readonly cpuUsage: number; // 0-100
  readonly memoryUsage: number; // 0-100
  readonly startedAt: Date;
  readonly lastHeartbeat: Date;
  readonly version: string;
  readonly capabilities: readonly string[];
  readonly supportedOperations: readonly SupportedOperation[];
  readonly healthScore: number; // 0-100
  readonly metadata: WorkerMetadata;
}

export interface WorkerMetadata {
  readonly location?: string;
  readonly platform?: string;
  readonly engineVersion?: string;
  readonly maxMemoryMb?: number;
  readonly maxCpuCores?: number;
  readonly priority?: number;
  readonly tags?: readonly string[];
}

// ── Worker Registration ─────────────────────────────────────────

export interface WorkerRegistration {
  readonly workerId: string;
  readonly workerName: string;
  readonly workerType: WorkerType;
  readonly engine: string;
  readonly maxConcurrentJobs: number;
  readonly capabilities: readonly string[];
  readonly supportedOperations: readonly SupportedOperation[];
  readonly metadata: WorkerMetadata;
}

// ── Worker Heartbeat ────────────────────────────────────────────

export interface WorkerHeartbeat {
  readonly workerId: string;
  readonly timestamp: Date;
  readonly status: WorkerState;
  readonly cpuUsage: number;
  readonly memoryUsage: number;
  readonly currentJobId: string | null;
  readonly queueLength: number;
  readonly errors: readonly string[];
  readonly averageProcessingTimeMs: number;
  readonly successRate: number; // 0-100
}

// ── Worker Allocation ───────────────────────────────────────────

export interface WorkerAllocationRequest {
  readonly operation: SupportedOperation;
  readonly jobId: string;
  readonly userId?: string;
  readonly priority?: number;
  readonly estimatedDurationMs?: number;
  readonly requiredCapabilities?: readonly string[];
  readonly preferredWorkerType?: WorkerType;
  readonly preferredEngine?: string;
  readonly affinityKey?: string;
}

export interface WorkerAllocationResult {
  readonly success: boolean;
  readonly workerId: string | null;
  readonly workerType: WorkerType | null;
  readonly engine: string | null;
  readonly estimatedStartTime: Date;
  readonly estimatedFinishTime: Date;
  readonly reservationToken: string | null;
  readonly queuePosition: number | null;
  readonly reason: string;
}

// ── Worker Reservation ──────────────────────────────────────────

export interface WorkerReservation {
  readonly reservationId: string;
  readonly workerId: string;
  readonly jobId: string;
  readonly reservedAt: Date;
  readonly expiresAt: Date;
  readonly token: string;
}

// ── Worker Metrics ──────────────────────────────────────────────

export interface WorkerMetrics {
  readonly workerId: string;
  readonly timestamp: Date;
  readonly totalJobsProcessed: number;
  readonly totalJobsCompleted: number;
  readonly totalJobsFailed: number;
  readonly averageProcessingTimeMs: number;
  readonly averageSuccessRate: number;
  readonly currentQueueLength: number;
  readonly totalUptimeMs: number;
  readonly totalBusyTimeMs: number;
  readonly totalIdleTimeMs: number;
  readonly peakMemoryUsage: number;
  readonly peakCpuUsage: number;
}

// ── Worker Health ───────────────────────────────────────────────

export interface WorkerHealth {
  readonly workerId: string;
  readonly timestamp: Date;
  readonly score: number; // 0-100
  readonly status: 'healthy' | 'degraded' | 'unhealthy' | 'critical';
  readonly issues: readonly HealthIssue[];
  readonly lastCheck: Date;
  readonly nextCheck: Date;
}

export interface HealthIssue {
  readonly code: string;
  readonly message: string;
  readonly severity: 'low' | 'medium' | 'high' | 'critical';
  readonly detectedAt: Date;
  readonly resolvedAt: Date | null;
}

// ── Worker Scaling ──────────────────────────────────────────────

export interface ScalingPolicy {
  readonly minWorkers: number;
  readonly maxWorkers: number;
  readonly scaleUpThreshold: number; // CPU/memory threshold
  readonly scaleDownThreshold: number;
  readonly cooldownMs: number;
  readonly scaleUpStep: number;
  readonly scaleDownStep: number;
  readonly enabled: boolean;
}

export interface ScalingAction {
  readonly action: 'scale_up' | 'scale_down' | 'no_change';
  readonly currentWorkers: number;
  readonly targetWorkers: number;
  readonly reason: string;
  readonly timestamp: Date;
}

// ── Worker Pool Configuration ───────────────────────────────────

export interface WorkerPoolConfiguration {
  readonly maxWorkers: number;
  readonly maxConcurrentJobsPerWorker: number;
  readonly maxConcurrentJobsPerUser: number;
  readonly maxConcurrentJobsPerEngine: number;
  readonly heartbeatIntervalMs: number;
  readonly heartbeatTimeoutMs: number;
  readonly healthCheckIntervalMs: number;
  readonly unhealthyThreshold: number;
  readonly failedThreshold: number;
  readonly autoRestart: boolean;
  readonly autoRecover: boolean;
  readonly loadBalancingStrategy: LoadBalancingStrategy;
  readonly scalingPolicy: ScalingPolicy;
  readonly reservationTimeoutMs: number;
  readonly idleWorkerTimeoutMs: number;
}

// ── Worker Pool Statistics ──────────────────────────────────────

export interface WorkerPoolStatistics {
  readonly totalWorkers: number;
  readonly activeWorkers: number;
  readonly idleWorkers: number;
  readonly busyWorkers: number;
  readonly pausedWorkers: number;
  readonly unhealthyWorkers: number;
  readonly failedWorkers: number;
  readonly totalJobsProcessed: number;
  readonly totalJobsCompleted: number;
  readonly totalJobsFailed: number;
  readonly averageProcessingTimeMs: number;
  readonly averageSuccessRate: number;
  readonly currentQueueLength: number;
  readonly overallLoad: number;
  readonly overallHealth: number;
}

// ── Worker Events ───────────────────────────────────────────────

export type WorkerEventType =
  | 'worker_registered'
  | 'worker_removed'
  | 'worker_heartbeat'
  | 'worker_assigned'
  | 'worker_released'
  | 'worker_failed'
  | 'worker_recovered'
  | 'worker_restarted'
  | 'worker_drained'
  | 'worker_paused'
  | 'worker_resumed'
  | 'scaling_started'
  | 'scaling_completed'
  | 'health_changed'
  | 'allocation_failed';

export interface WorkerEvent {
  readonly type: WorkerEventType;
  readonly workerId: string;
  readonly timestamp: Date;
  readonly data?: Record<string, unknown>;
}

export type WorkerEventListener = (event: WorkerEvent) => void;

// ── Worker Audit Log ────────────────────────────────────────────

export interface WorkerAuditEntry {
  readonly workerId: string;
  readonly action: string;
  readonly timestamp: Date;
  readonly durationMs: number;
  readonly jobId: string | null;
  readonly outcome: 'success' | 'failure' | 'skipped';
  readonly details?: Record<string, unknown>;
}

// ── Load Balancer ───────────────────────────────────────────────

export interface LoadBalancerConfig {
  readonly strategy: LoadBalancingStrategy;
  readonly weights?: Map<WorkerType, number>;
  readonly affinityRules?: readonly AffinityRule[];
}

export interface AffinityRule {
  readonly key: string;
  readonly preferredWorkers: readonly string[];
  readonly avoidedWorkers: readonly string[];
}

// ── Default Configuration ───────────────────────────────────────

export const DEFAULT_WORKER_POOL_CONFIG: WorkerPoolConfiguration = {
  maxWorkers: 100,
  maxConcurrentJobsPerWorker: 5,
  maxConcurrentJobsPerUser: 10,
  maxConcurrentJobsPerEngine: 50,
  heartbeatIntervalMs: 10000,
  heartbeatTimeoutMs: 30000,
  healthCheckIntervalMs: 60000,
  unhealthyThreshold: 3,
  failedThreshold: 5,
  autoRestart: true,
  autoRecover: true,
  loadBalancingStrategy: 'least_loaded',
  scalingPolicy: {
    minWorkers: 2,
    maxWorkers: 50,
    scaleUpThreshold: 80,
    scaleDownThreshold: 20,
    cooldownMs: 300000,
    scaleUpStep: 2,
    scaleDownStep: 1,
    enabled: true,
  },
  reservationTimeoutMs: 30000,
  idleWorkerTimeoutMs: 300000,
};

// ── Worker Utilities ────────────────────────────────────────────

/**
 * Get worker state display name
 */
export function getWorkerStateName(state: WorkerState): string {
  const names: Record<WorkerState, string> = {
    registering: 'Registering',
    idle: 'Idle',
    busy: 'Busy',
    paused: 'Paused',
    draining: 'Draining',
    unhealthy: 'Unhealthy',
    failed: 'Failed',
    restarting: 'Restarting',
    stopped: 'Stopped',
    shutdown: 'Shutdown',
  };
  return names[state] ?? state;
}

/**
 * Get worker type display name
 */
export function getWorkerTypeName(type: WorkerType): string {
  const names: Record<WorkerType, string> = {
    word: 'Word Worker',
    excel: 'Excel Worker',
    powerpoint: 'PowerPoint Worker',
    pdf: 'PDF Worker',
    ocr: 'OCR Worker',
    image: 'Image Worker',
    ai: 'AI Worker',
    translation: 'Translation Worker',
    markdown: 'Markdown Worker',
    security: 'Security Worker',
    comparison: 'Comparison Worker',
    compression: 'Compression Worker',
    general: 'General Worker',
  };
  return names[type] ?? type;
}

/**
 * Check if worker can accept jobs
 */
export function canAcceptJobs(worker: WorkerInfo): boolean {
  return (
    worker.status === 'idle' &&
    worker.currentLoad < 100 &&
    worker.healthScore > 50
  );
}

/**
 * Check if worker is available for allocation
 */
export function isWorkerAvailable(worker: WorkerInfo): boolean {
  return (
    worker.status === 'idle' &&
    worker.currentJobId === null &&
    worker.healthScore > 50
  );
}

/**
 * Calculate worker priority score
 */
export function calculateWorkerPriority(worker: WorkerInfo): number {
  const healthWeight = 0.3;
  const loadWeight = 0.4;
  const speedWeight = 0.3;

  const healthScore = worker.healthScore / 100;
  const loadScore = (100 - worker.currentLoad) / 100;
  const speedScore = worker.metadata.priority ?? 50;

  return (
    healthScore * healthWeight +
    loadScore * loadWeight +
    (speedScore / 100) * speedWeight
  ) * 100;
}
