// ============================================================
// Intelligent Auto-Routing Engine
// Exports for the routing system
// ============================================================

export { IntelligentRoutingEngine, createIntelligentRoutingEngine } from './IntelligentRoutingEngine'
export { EngineScorer } from './EngineScorer'
export { RoutingRules } from './RoutingRules'
export {
  AutomaticStrategy,
  QualityPriorityStrategy,
  SpeedPriorityStrategy,
  OfflineOnlyStrategy,
  EnterpriseQualityStrategy,
  ManualOverrideStrategy,
  createRoutingStrategy,
} from './RoutingStrategy'
export { createRoutingDecision, createRoutingReport } from './RoutingDecision'
export { generateRoutingReport, formatReportSummary, formatDetailedReport } from './RoutingReport'
export { RoutingEventEmitter, routingEventEmitter } from './RoutingEvents'
export { RoutingValidator } from './RoutingValidator'
export {
  createRoutingConfig,
  getModeConfig,
  mergeRoutingConfig,
  DEFAULT_ROUTING_CONFIG,
  DEFAULT_ROUTING_WEIGHTS,
  DEFAULT_ENGINE_PRIORITIES,
} from './RoutingConfig'

// Types
export type {
  RoutingMode,
  DocumentContext,
  EngineContext,
  RoutingRequest,
  EngineScore,
  RoutingDecision,
  RoutingReport,
  RoutingRule,
  RoutingCondition,
  RoutingAction,
  RoutingStrategy,
  RoutingConfig,
  RoutingWeights,
  EnginePriorityConfig,
  RoutingEventType,
  RoutingEvent,
  RoutingValidation,
  EngineHealthStatus,
  BenchmarkData,
  RoutingResult,
} from './RoutingTypes'
