/**
 * Pipeline Types
 *
 * Core type definitions for the Conversion Pipeline Manager.
 */

import type {
  SupportedOperation,
  EngineRegistration,
} from '../engineCapabilityRegistry/RegistryTypes';
import type {
  DocumentAnalysis,
} from '../analyzers/types';
import type {
  ComplexityResult,
} from '../complexityAnalyzer/ComplexityTypes';
import type {
  SelectionResult,
} from '../engineSelector/SelectionTypes';

// ── Pipeline States ─────────────────────────────────────────────

export type PipelineState =
  | 'created'
  | 'queued'
  | 'validating'
  | 'analyzing'
  | 'selecting_engine'
  | 'waiting_for_worker'
  | 'processing'
  | 'validating_output'
  | 'storing'
  | 'generating_link'
  | 'completed'
  | 'failed'
  | 'cancelled'
  | 'paused'
  | 'timeout';

// ── Pipeline Stages ─────────────────────────────────────────────

export type PipelineStageId =
  | 'upload'
  | 'validate_input'
  | 'document_analysis'
  | 'complexity_analysis'
  | 'engine_selection'
  | 'resource_reservation'
  | 'worker_assignment'
  | 'conversion'
  | 'quality_validation'
  | 'store_output'
  | 'generate_download'
  | 'cleanup'
  | 'complete';

// ── Job Priority ────────────────────────────────────────────────

export type JobPriority = 'low' | 'normal' | 'high' | 'urgent';

// ── Conversion Job ──────────────────────────────────────────────

export interface ConversionJob {
  readonly jobId: string;
  readonly userId: string;
  readonly sessionId: string;
  readonly operation: SupportedOperation;
  readonly inputFile: InputFile;
  readonly outputFormat: OutputFormat;
  readonly status: PipelineState;
  readonly priority: JobPriority;
  readonly createdAt: Date;
  readonly startedAt: Date | null;
  readonly completedAt: Date | null;
  readonly currentStage: PipelineStageId;
  readonly selectedEngine: EngineRegistration | null;
  readonly assignedWorker: WorkerInfo | null;
  readonly retryCount: number;
  readonly timeout: TimeoutConfig;
  readonly estimatedDuration: number;
  readonly progress: ProgressInfo;
  readonly warnings: readonly PipelineWarning[];
  readonly errors: readonly PipelineError[];
  readonly result: ConversionResult | null;
  readonly metadata: JobMetadata;
}

// ── Input File ──────────────────────────────────────────────────

export interface InputFile {
  readonly fileName: string;
  readonly fileSize: number;
  readonly mimeType: string;
  readonly fileExtension: string;
  readonly storageKey: string;
}

// ── Output Format ───────────────────────────────────────────────

export type OutputFormat =
  | 'pdf'
  | 'docx'
  | 'xlsx'
  | 'pptx'
  | 'html'
  | 'png'
  | 'jpg'
  | 'txt';

// ── Worker Info ─────────────────────────────────────────────────

export interface WorkerInfo {
  readonly workerId: string;
  readonly workerType: 'local' | 'remote' | 'cloud';
  readonly status: 'idle' | 'busy' | 'offline';
  readonly currentJobId: string | null;
}

// ── Timeout Config ──────────────────────────────────────────────

export interface TimeoutConfig {
  readonly stageTimeoutMs: number;
  readonly jobTimeoutMs: number;
  readonly workerTimeoutMs: number;
  readonly cancellationTimeoutMs: number;
}

// ── Progress Info ───────────────────────────────────────────────

export interface ProgressInfo {
  readonly currentStage: PipelineStageId;
  readonly overallProgress: number; // 0-100
  readonly stageProgress: number; // 0-100
  readonly estimatedRemainingMs: number;
  readonly workerStatus: string;
  readonly currentEngine: string | null;
}

// ── Pipeline Warning ────────────────────────────────────────────

export interface PipelineWarning {
  readonly code: string;
  readonly message: string;
  readonly stage: PipelineStageId;
  readonly timestamp: Date;
}

// ── Pipeline Error ──────────────────────────────────────────────

export interface PipelineError {
  readonly code: string;
  readonly message: string;
  readonly stage: PipelineStageId;
  readonly timestamp: Date;
  readonly retryable: boolean;
  readonly details?: Record<string, unknown>;
}

// ── Conversion Result ───────────────────────────────────────────

export interface ConversionResult {
  readonly outputStorageKey: string;
  readonly outputFileSize: number;
  readonly outputMimeType: string;
  readonly qualityScore: number;
  readonly layoutFidelity: number;
  readonly conversionTimeMs: number;
}

// ── Job Metadata ────────────────────────────────────────────────

export interface JobMetadata {
  readonly clientIp?: string;
  readonly userAgent?: string;
  readonly source?: string;
  readonly tags?: readonly string[];
}

// ── Pipeline Configuration ──────────────────────────────────────

export interface PipelineConfiguration {
  readonly stages: readonly PipelineStageConfig[];
  readonly timeouts: TimeoutConfig;
  readonly retryPolicy: RetryPolicy;
  readonly validationRules: readonly ValidationRule[];
  readonly parallelStages: readonly PipelineStageId[][];
}

export interface PipelineStageConfig {
  readonly stageId: PipelineStageId;
  readonly enabled: boolean;
  readonly timeoutMs: number;
  readonly required: boolean;
  readonly order: number;
}

// ── Retry Policy ────────────────────────────────────────────────

export interface RetryPolicy {
  readonly maxRetries: number;
  readonly retryDelayMs: number;
  readonly backoffMultiplier: number;
  readonly retryConditions: readonly RetryCondition[];
}

export interface RetryCondition {
  readonly errorCode: string;
  readonly retryable: boolean;
  readonly maxRetries?: number;
}

// ── Validation Rule ─────────────────────────────────────────────

export interface ValidationRule {
  readonly ruleId: string;
  readonly stage: PipelineStageId;
  readonly condition: string;
  readonly message: string;
  readonly severity: 'error' | 'warning';
}

// ── Pipeline Stage Handler ──────────────────────────────────────

export interface PipelineStageHandler {
  readonly stageId: PipelineStageId;
  readonly name: string;
  execute(context: PipelineContext): Promise<PipelineStageResult>;
  canExecute?(context: PipelineContext): boolean;
  rollback?(context: PipelineContext): Promise<void>;
}

export interface PipelineStageResult {
  readonly success: boolean;
  readonly output: Record<string, unknown>;
  readonly warnings?: readonly PipelineWarning[];
  readonly errors?: readonly PipelineError[];
  readonly durationMs: number;
}

// ── Pipeline Context ────────────────────────────────────────────

export interface PipelineContext {
  readonly jobId: string;
  readonly job: ConversionJob;
  readonly documentAnalysis: DocumentAnalysis | null;
  readonly complexityResult: ComplexityResult | null;
  readonly selectionResult: SelectionResult | null;
  readonly stageOutputs: Map<PipelineStageId, PipelineStageResult>;
  readonly abortSignal: AbortSignal;
}

// ── Pipeline Events ─────────────────────────────────────────────

export type PipelineEventType =
  | 'job_created'
  | 'job_queued'
  | 'job_started'
  | 'stage_started'
  | 'stage_completed'
  | 'stage_failed'
  | 'analysis_completed'
  | 'engine_selected'
  | 'worker_assigned'
  | 'conversion_started'
  | 'conversion_completed'
  | 'validation_passed'
  | 'validation_failed'
  | 'retry_started'
  | 'retry_completed'
  | 'job_cancelled'
  | 'job_failed'
  | 'job_completed'
  | 'progress_updated';

export interface PipelineEvent {
  readonly type: PipelineEventType;
  readonly jobId: string;
  readonly timestamp: Date;
  readonly stage?: PipelineStageId;
  readonly data?: Record<string, unknown>;
}

export type PipelineEventListener = (event: PipelineEvent) => void;

// ── Audit Log Entry ─────────────────────────────────────────────

export interface AuditLogEntry {
  readonly jobId: string;
  readonly stage: PipelineStageId;
  readonly action: string;
  readonly timestamp: Date;
  readonly durationMs: number;
  readonly engineUsed: string | null;
  readonly workerUsed: string | null;
  readonly retryAttempt: number;
  readonly validationResults: readonly ValidationResult[];
  readonly outcome: 'success' | 'failure' | 'skipped';
  readonly details?: Record<string, unknown>;
}

export interface ValidationResult {
  readonly ruleId: string;
  readonly passed: boolean;
  readonly message: string;
}

// ── Progress Snapshot ───────────────────────────────────────────

export interface ProgressSnapshot {
  readonly jobId: string;
  readonly state: PipelineState;
  readonly currentStage: PipelineStageId;
  readonly overallProgress: number;
  readonly stageProgress: number;
  readonly elapsedMs: number;
  readonly estimatedRemainingMs: number;
  readonly stageHistory: readonly StageHistoryEntry[];
}

export interface StageHistoryEntry {
  readonly stage: PipelineStageId;
  readonly startedAt: Date;
  completedAt: Date | null;
  durationMs: number | null;
  status: 'pending' | 'running' | 'completed' | 'failed' | 'skipped';
}

// ── Default Configuration ───────────────────────────────────────

export const DEFAULT_TIMEOUTS: TimeoutConfig = {
  stageTimeoutMs: 60000, // 1 minute per stage
  jobTimeoutMs: 300000, // 5 minutes total
  workerTimeoutMs: 30000, // 30 seconds for worker
  cancellationTimeoutMs: 5000, // 5 seconds for cancellation
};

export const DEFAULT_RETRY_POLICY: RetryPolicy = {
  maxRetries: 3,
  retryDelayMs: 1000,
  backoffMultiplier: 2,
  retryConditions: [
    { errorCode: 'WORKER_FAILURE', retryable: true },
    { errorCode: 'ENGINE_FAILURE', retryable: true },
    { errorCode: 'TIMEOUT', retryable: true },
    { errorCode: 'NETWORK_ERROR', retryable: true },
    { errorCode: 'VALIDATION_ERROR', retryable: false },
    { errorCode: 'CORRUPTED_FILE', retryable: false },
  ],
};

export const DEFAULT_STAGES: readonly PipelineStageConfig[] = [
  { stageId: 'upload', enabled: true, timeoutMs: 30000, required: true, order: 1 },
  { stageId: 'validate_input', enabled: true, timeoutMs: 10000, required: true, order: 2 },
  { stageId: 'document_analysis', enabled: true, timeoutMs: 60000, required: true, order: 3 },
  { stageId: 'complexity_analysis', enabled: true, timeoutMs: 30000, required: true, order: 4 },
  { stageId: 'engine_selection', enabled: true, timeoutMs: 10000, required: true, order: 5 },
  { stageId: 'resource_reservation', enabled: true, timeoutMs: 10000, required: true, order: 6 },
  { stageId: 'worker_assignment', enabled: true, timeoutMs: 30000, required: true, order: 7 },
  { stageId: 'conversion', enabled: true, timeoutMs: 120000, required: true, order: 8 },
  { stageId: 'quality_validation', enabled: true, timeoutMs: 30000, required: true, order: 9 },
  { stageId: 'store_output', enabled: true, timeoutMs: 30000, required: true, order: 10 },
  { stageId: 'generate_download', enabled: true, timeoutMs: 10000, required: true, order: 11 },
  { stageId: 'cleanup', enabled: true, timeoutMs: 10000, required: false, order: 12 },
  { stageId: 'complete', enabled: true, timeoutMs: 5000, required: true, order: 13 },
];

export const DEFAULT_PIPELINE_CONFIG: PipelineConfiguration = {
  stages: DEFAULT_STAGES,
  timeouts: DEFAULT_TIMEOUTS,
  retryPolicy: DEFAULT_RETRY_POLICY,
  validationRules: [],
  parallelStages: [],
};
