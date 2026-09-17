// ============================================================
// Feature Detection Module
// Office Feature Detection Engine - Barrel Exports
// ============================================================

// Main analyzer
export { OfficeFeatureAnalyzer } from "./OfficeFeatureAnalyzer"

// Format-specific analyzers
export { WordFeatureAnalyzer } from "./WordFeatureAnalyzer"
export { ExcelFeatureAnalyzer } from "./ExcelFeatureAnalyzer"
export { PowerPointFeatureAnalyzer } from "./PowerPointFeatureAnalyzer"

// Supporting services
export { FeatureClassifier } from "./FeatureClassifier"
export { ComplexityEstimator } from "./ComplexityEstimator"
export { EngineRecommendationService } from "./EngineRecommendationService"
export { FeatureValidation } from "./FeatureValidation"

// Events and logging
export { FeatureEvent } from "./FeatureEvents"
export { FeatureLogger } from "./FeatureLogger"

// Types
export type {
  OfficeDocumentType,
  FeatureClassification,
  ComplexityLevel,
  EngineRecommendation,
  Severity,
  WordFeatures,
  ExcelFeatures,
  PowerPointFeatures,
  DetectedFeature,
  ComplexityMetrics,
  QualityEstimation,
  ValidationError,
  OfficeFeatureReport,
  AnalysisOptions,
  FeatureDetectionResult,
  EngineCapability,
  FeatureEventData,
} from "./FeatureTypes"
