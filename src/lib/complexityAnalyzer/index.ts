/**
 * Complexity Analyzer
 *
 * Public API for the Document Complexity Analyzer Service.
 */

// Main Analyzer
export { ComplexityAnalyzerImpl, createComplexityAnalyzer } from './ComplexityAnalyzer';

// Types
export type {
  ComplexityLevel,
  ComplexityResult,
  ComplexityWarning,
  ComplexityFactorDetail,
  ComplexityConfig,
  ComplexityLogEntry,
  ResourceEstimate,
  ComplexityRule,
  RuleCategory,
  RuleSeverity,
  RuleResult,
  RuleEvaluationResult,
} from './ComplexityTypes';

// Constants
export {
  COMPLEXITY_THRESHOLDS,
  DEFAULT_ENGINE_MAP,
  DEFAULT_COMPLEXITY_CONFIG,
} from './ComplexityTypes';

// Rule Engine
export { RuleEngine } from './RuleEngine';

// Calculator
export {
  calculateComplexityScore,
  determineComplexityLevel,
  calculateFactorDetails,
  generateReasoning,
} from './ComplexityCalculator';

// Resource Estimator
export { estimateResources, getComplexityLevel } from './ResourceEstimator';

// Recommendation Engine
export { recommendEngine, generateEngineReasoning } from './RecommendationEngine';

// Logger
export { ComplexityLogger } from './ComplexityLogger';

// Rules
export { ALL_COMPLEXITY_RULES } from './ComplexityRules';
