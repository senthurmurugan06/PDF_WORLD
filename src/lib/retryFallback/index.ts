/**
 * Retry Fallback Module
 *
 * Enterprise automatic retry and fallback manager for document conversion.
 */

// ── Types ───────────────────────────────────────────────────────
export type {
  FailureCategory,
  RecoveryStrategy,
  RecoveryStatus,
  BackoffType,
  FailureInfo,
  RecoveryPlan,
  RecoveryResult,
  RetryPolicyConfig,
  RetryCondition,
  FallbackPolicyConfig,
  EngineSelectionCriteria,
  WorkerSelectionCriteria,
  SimilarityThresholds,
  QualityThresholds,
  EnginePerformance,
  DocumentTypePerformance,
  OperationPerformance,
  ComplexityPerformance,
  RecoveryHistoryEntry,
  RecoveryMetrics,
  FailureCategoryMetric,
  EngineRecoveryPerformance,
  WorkerRecoveryPerformance,
  RetryFallbackConfiguration,
} from './RecoveryTypes';

// ── Utility Functions ───────────────────────────────────────────
export {
  getFailureCategoryLabel,
  getRecoveryStrategyLabel,
  getRecoveryStatusLabel,
  isRetryStrategy,
  isPermanentFailure,
} from './RecoveryTypes';

// ── Failure Analyzer ────────────────────────────────────────────
export { FailureAnalyzer } from './FailureAnalyzer';
export type { FailureAnalysis } from './FailureAnalyzer';

// ── Recovery Planner ────────────────────────────────────────────
export { RecoveryPlanner } from './RecoveryPlanner';

// ── Retry Manager ───────────────────────────────────────────────
export { RetryManager } from './RetryManager';

// ── Fallback Manager ────────────────────────────────────────────
export { FallbackManager } from './FallbackManager';

// ── Strategy Selector ───────────────────────────────────────────
export { StrategySelector } from './StrategySelector';

// ── Retry Policy ────────────────────────────────────────────────
export { RetryPolicy } from './RetryPolicy';

// ── Fallback Policy ─────────────────────────────────────────────
export { FallbackPolicy } from './FallbackPolicy';

// ── Recovery History ────────────────────────────────────────────
export { RecoveryHistory } from './RecoveryHistory';

// ── Recovery Metrics ────────────────────────────────────────────
export { RecoveryMetricsManager } from './RecoveryMetrics';

// ── Events ──────────────────────────────────────────────────────
export { RecoveryEventPublisher } from './RecoveryEvents';
export type { RecoveryEvent, RecoveryEventHandler } from './RecoveryEvents';
export { RecoveryEventType } from './RecoveryEvents';

// ── Logger ──────────────────────────────────────────────────────
export { RecoveryLogger } from './RecoveryLogger';
export type { RecoveryLogEntry } from './RecoveryLogger';
export { LogLevel } from './RecoveryLogger';

// ── Main Manager ────────────────────────────────────────────────
export { RetryFallbackManager } from './RetryFallbackManager';
export type { RecoveryExecutor } from './RetryFallbackManager';
