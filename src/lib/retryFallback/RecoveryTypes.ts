/**
 * Recovery Types
 *
 * Core types and interfaces for the Enterprise Automatic Retry & Fallback Manager.
 */

// ── Failure Categories ──────────────────────────────────────────

/**
 * Failure category
 */
export type FailureCategory =
  | 'worker_failure'
  | 'engine_failure'
  | 'storage_failure'
  | 'validation_failure'
  | 'similarity_failure'
  | 'timeout'
  | 'cancellation'
  | 'network_failure'
  | 'corrupted_output'
  | 'unsupported_document'
  | 'resource_exhaustion'
  | 'unexpected_exception';

/**
 * Recovery strategy
 */
export type RecoveryStrategy =
  | 'retry_same_worker'
  | 'retry_different_worker'
  | 'retry_same_engine'
  | 'retry_different_engine'
  | 'retry_different_engine_version'
  | 'retry_lower_quality_profile'
  | 'retry_higher_quality_profile'
  | 'retry_enterprise_engine'
  | 'retry_cloud_engine'
  | 'retry_offline_engine'
  | 'manual_escalation'
  | 'permanent_failure';

/**
 * Recovery status
 */
export type RecoveryStatus =
  | 'pending'
  | 'analyzing'
  | 'planning'
  | 'executing'
  | 'completed'
  | 'failed'
  | 'cancelled'
  | 'manual_review';

/**
 * Retry backoff type
 */
export type BackoffType = 'exponential' | 'linear' | 'immediate' | 'fixed';

// ── Failure Information ─────────────────────────────────────────

/**
 * Failure information
 */
export interface FailureInfo {
  readonly failureId: string;
  readonly jobId: string;
  readonly category: FailureCategory;
  readonly message: string;
  readonly stackTrace: string | null;
  readonly timestamp: Date;
  readonly engineUsed: string;
  readonly workerId: string | null;
  readonly operation: string;
  readonly documentType: string;
  readonly complexityLevel: string;
  readonly executionTime: number;
  readonly similarityScore: number | null;
  readonly qualityScore: number | null;
  readonly metadata: Record<string, unknown>;
}

// ── Recovery Plan ───────────────────────────────────────────────

/**
 * Recovery plan
 */
export interface RecoveryPlan {
  readonly recoveryId: string;
  readonly jobId: string;
  readonly strategy: RecoveryStrategy;
  readonly reason: string;
  readonly selectedEngine: string;
  readonly selectedWorker: string | null;
  readonly retryCount: number;
  readonly maxRetries: number;
  readonly expectedQuality: number;
  readonly expectedSimilarity: number;
  readonly estimatedDuration: number;
  readonly estimatedSuccessProbability: number;
  readonly warnings: ReadonlyArray<string>;
  readonly createdAt: Date;
}

// ── Recovery Result ─────────────────────────────────────────────

/**
 * Recovery result
 */
export interface RecoveryResult {
  readonly recoveryId: string;
  readonly jobId: string;
  readonly status: RecoveryStatus;
  readonly strategy: RecoveryStrategy;
  readonly success: boolean;
  readonly retryCount: number;
  readonly fallbackCount: number;
  readonly previousWorkers: ReadonlyArray<string>;
  readonly previousEngines: ReadonlyArray<string>;
  readonly failureReasons: ReadonlyArray<string>;
  readonly similarityScores: ReadonlyArray<number>;
  readonly qualityScores: ReadonlyArray<number>;
  readonly executionTimes: ReadonlyArray<number>;
  readonly finalEngine: string;
  readonly finalWorker?: string | null;
  readonly duration: number;
  readonly timestamp: Date;
}

// ── Retry Policy ────────────────────────────────────────────────

/**
 * Retry policy configuration
 */
export interface RetryPolicyConfig {
  readonly maxRetries: number;
  readonly backoffType: BackoffType;
  readonly initialDelayMs: number;
  readonly maxDelayMs: number;
  readonly backoffMultiplier: number;
  readonly retryWindowMs: number;
  readonly retryConditions: ReadonlyArray<RetryCondition>;
}

/**
 * Retry condition
 */
export interface RetryCondition {
  readonly category: FailureCategory;
  readonly shouldRetry: boolean;
  readonly maxRetries: number;
  readonly delayMs: number;
}

// ── Fallback Policy ─────────────────────────────────────────────

/**
 * Fallback policy configuration
 */
export interface FallbackPolicyConfig {
  readonly enabledStrategies: ReadonlyArray<RecoveryStrategy>;
  readonly engineSelectionCriteria: EngineSelectionCriteria;
  readonly workerSelectionCriteria: WorkerSelectionCriteria;
  readonly similarityThresholds: SimilarityThresholds;
  readonly qualityThresholds: QualityThresholds;
}

/**
 * Engine selection criteria
 */
export interface EngineSelectionCriteria {
  readonly preferHighSimilarity: boolean;
  readonly preferLowLatency: boolean;
  readonly preferHighSuccessRate: boolean;
  readonly maxComplexity: string;
  readonly requiredCapabilities: ReadonlyArray<string>;
}

/**
 * Worker selection criteria
 */
export interface WorkerSelectionCriteria {
  readonly preferHealthyWorkers: boolean;
  readonly preferLowLoad: boolean;
  readonly avoidRecentFailures: boolean;
  readonly minHealthScore: number;
}

/**
 * Similarity thresholds
 */
export interface SimilarityThresholds {
  readonly accept: number;
  readonly warning: number;
  readonly retry: number;
  readonly fallback: number;
}

/**
 * Quality thresholds
 */
export interface QualityThresholds {
  readonly accept: number;
  readonly warning: number;
  readonly retry: number;
  readonly fallback: number;
}

// ── Engine Performance ──────────────────────────────────────────

/**
 * Engine performance data
 */
export interface EnginePerformance {
  readonly engine: string;
  readonly successRate: number;
  readonly failureRate: number;
  readonly averageSimilarity: number;
  readonly averageQuality: number;
  readonly averageRuntime: number;
  readonly totalAttempts: number;
  readonly lastUpdated: Date;
  readonly performanceByDocumentType: ReadonlyArray<DocumentTypePerformance>;
  readonly performanceByOperation: ReadonlyArray<OperationPerformance>;
  readonly performanceByComplexity: ReadonlyArray<ComplexityPerformance>;
}

/**
 * Document type performance
 */
export interface DocumentTypePerformance {
  readonly documentType: string;
  readonly successRate: number;
  readonly averageSimilarity: number;
  readonly averageQuality: number;
}

/**
 * Operation performance
 */
export interface OperationPerformance {
  readonly operation: string;
  readonly successRate: number;
  readonly averageSimilarity: number;
  readonly averageQuality: number;
}

/**
 * Complexity performance
 */
export interface ComplexityPerformance {
  readonly complexityLevel: string;
  readonly successRate: number;
  readonly averageSimilarity: number;
  readonly averageQuality: number;
}

// ── Recovery History ────────────────────────────────────────────

/**
 * Recovery history entry
 */
export interface RecoveryHistoryEntry {
  readonly recoveryId: string;
  readonly jobId: string;
  readonly failureCategory: FailureCategory;
  readonly strategy: RecoveryStrategy;
  readonly success: boolean;
  readonly retryCount: number;
  readonly fallbackCount: number;
  readonly duration: number;
  readonly timestamp: Date;
  readonly originalEngine: string;
  readonly finalEngine: string;
  readonly finalWorker?: string | null;
  readonly similarityScore: number | null;
  readonly qualityScore: number | null;
}

// ── Recovery Metrics ────────────────────────────────────────────

/**
 * Recovery metrics
 */
export interface RecoveryMetrics {
  readonly timestamp: Date;
  readonly totalRecoveries: number;
  readonly successfulRecoveries: number;
  readonly failedRecoveries: number;
  readonly retrySuccessRate: number;
  readonly fallbackSuccessRate: number;
  readonly averageRecoveryTime: number;
  readonly recoveryFrequency: number;
  readonly failureCategories: ReadonlyArray<FailureCategoryMetric>;
  readonly engineRecoveryPerformance: ReadonlyArray<EngineRecoveryPerformance>;
  readonly workerRecoveryPerformance: ReadonlyArray<WorkerRecoveryPerformance>;
}

/**
 * Failure category metric
 */
export interface FailureCategoryMetric {
  readonly category: FailureCategory;
  readonly count: number;
  readonly percentage: number;
  readonly averageRecoveryTime: number;
}

/**
 * Engine recovery performance
 */
export interface EngineRecoveryPerformance {
  readonly engine: string;
  readonly recoveryAttempts: number;
  readonly successfulRecoveries: number;
  readonly successRate: number;
}

/**
 * Worker recovery performance
 */
export interface WorkerRecoveryPerformance {
  readonly worker: string;
  readonly recoveryAttempts: number;
  readonly successfulRecoveries: number;
  readonly successRate: number;
}

// ── Events ──────────────────────────────────────────────────────

/**
 * Recovery event type
 */
export type RecoveryEventType =
  | 'retry_started'
  | 'retry_completed'
  | 'retry_failed'
  | 'fallback_started'
  | 'fallback_completed'
  | 'recovery_succeeded'
  | 'recovery_failed'
  | 'manual_review_required';

/**
 * Recovery event
 */
export interface RecoveryEvent {
  readonly type: RecoveryEventType;
  readonly recoveryId: string;
  readonly jobId: string;
  readonly timestamp: Date;
  readonly data: Record<string, unknown>;
}

// ── Configuration ───────────────────────────────────────────────

/**
 * Retry fallback configuration
 */
export interface RetryFallbackConfiguration {
  readonly retryPolicy: RetryPolicyConfig;
  readonly fallbackPolicy: FallbackPolicyConfig;
  readonly enableAutomaticRecovery: boolean;
  readonly maxConcurrentRecoveries: number;
  readonly recoveryTimeoutMs: number;
  readonly enableManualEscalation: boolean;
  readonly enableEngineLearning: boolean;
}

// ── Utility Functions ───────────────────────────────────────────

/**
 * Get failure category label
 */
export function getFailureCategoryLabel(category: FailureCategory): string {
  const labels: Record<FailureCategory, string> = {
    worker_failure: 'Worker Failure',
    engine_failure: 'Engine Failure',
    storage_failure: 'Storage Failure',
    validation_failure: 'Validation Failure',
    similarity_failure: 'Similarity Failure',
    timeout: 'Timeout',
    cancellation: 'Cancellation',
    network_failure: 'Network Failure',
    corrupted_output: 'Corrupted Output',
    unsupported_document: 'Unsupported Document',
    resource_exhaustion: 'Resource Exhaustion',
    unexpected_exception: 'Unexpected Exception',
  };
  return labels[category];
}

/**
 * Get recovery strategy label
 */
export function getRecoveryStrategyLabel(strategy: RecoveryStrategy): string {
  const labels: Record<RecoveryStrategy, string> = {
    retry_same_worker: 'Retry Same Worker',
    retry_different_worker: 'Retry Different Worker',
    retry_same_engine: 'Retry Same Engine',
    retry_different_engine: 'Retry Different Engine',
    retry_different_engine_version: 'Retry Different Engine Version',
    retry_lower_quality_profile: 'Retry Lower Quality Profile',
    retry_higher_quality_profile: 'Retry Higher Quality Profile',
    retry_enterprise_engine: 'Retry Enterprise Engine',
    retry_cloud_engine: 'Retry Cloud Engine',
    retry_offline_engine: 'Retry Offline Engine',
    manual_escalation: 'Manual Escalation',
    permanent_failure: 'Permanent Failure',
  };
  return labels[strategy];
}

/**
 * Get recovery status label
 */
export function getRecoveryStatusLabel(status: RecoveryStatus): string {
  const labels: Record<RecoveryStatus, string> = {
    pending: 'Pending',
    analyzing: 'Analyzing',
    planning: 'Planning',
    executing: 'Executing',
    completed: 'Completed',
    failed: 'Failed',
    cancelled: 'Cancelled',
    manual_review: 'Manual Review',
  };
  return labels[status];
}

/**
 * Is retry strategy
 */
export function isRetryStrategy(strategy: RecoveryStrategy): boolean {
  return strategy.startsWith('retry_');
}

/**
 * Is permanent failure
 */
export function isPermanentFailure(strategy: RecoveryStrategy): boolean {
  return strategy === 'permanent_failure' || strategy === 'manual_escalation';
}
