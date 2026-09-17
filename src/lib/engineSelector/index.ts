/**
 * Engine Selector
 *
 * Public API for the Intelligent Engine Selector subsystem.
 */

// ── Core ────────────────────────────────────────────────────────
export { EngineSelector, getDefaultSelector, resetDefaultSelector, selectEngine } from './EngineSelector';
export { SelectionEngine, getDefaultSelectionEngine, resetDefaultSelectionEngine } from './SelectionEngine';
export { DecisionEngine, getDefaultDecisionEngine, resetDefaultDecisionEngine } from './DecisionEngine';
export { ScoringEngine, getDefaultScoringEngine, resetDefaultScoringEngine } from './ScoringEngine';
export { RuleEngine, getDefaultRuleEngine, resetDefaultRuleEngine } from './RuleEngine';
export { EngineRanking, getDefaultEngineRanking, resetDefaultEngineRanking } from './EngineRanking';
export { FallbackPlanner, getDefaultFallbackPlanner, resetDefaultFallbackPlanner } from './FallbackPlanner';
export { ProfileManager, getDefaultProfileManager, resetDefaultProfileManager } from './ProfileManager';
export { ResourceMonitor, getDefaultResourceMonitor, resetDefaultResourceMonitor } from './ResourceMonitor';

// ── Types ───────────────────────────────────────────────────────
export type {
  ConversionProfile,
  ProfileWeights,
  SelectionConfig,
  SelectionInput,
  SystemResources,
  UserPreferences,
  SelectionResult,
  RankedEngine,
  ScoringFactor,
  SelectionWarning,
  SelectionRule,
  SelectionContext,
  SelectionRuleResult,
  FallbackPlan,
  RetryStrategy,
  EngineHistoricalStats,
  SelectionEvent,
  SelectionEventType,
  SelectionEventListener,
  SelectionLogEntry,
  SelectionLogLevel,
  SelectionStatistics,
} from './SelectionTypes';

export {
  DEFAULT_SELECTION_CONFIG,
  DEFAULT_PROFILES,
} from './SelectionTypes';

// ── Events ──────────────────────────────────────────────────────
export { SelectionEventEmitter, createSelectionEvent, SELECTION_EVENTS, EVENT_DESCRIPTIONS } from './SelectionEvents';

// ── Logger ──────────────────────────────────────────────────────
export { SelectionLogger, getDefaultSelectionLogger, resetDefaultSelectionLogger } from './SelectionLogger';
