/**
 * Quality Validation Module
 *
 * Enterprise quality validation engine for document conversion.
 */

// ── Types ───────────────────────────────────────────────────────
export type {
  ValidationStatus,
  QualityGrade,
  ValidationType,
  IssueSeverity,
  ValidationResult,
  ValidationIssue,
  ValidatorResult,
  ValidationConfiguration,
  QualityThresholds,
  ScoringWeights,
  ValidationRuleConfig,
  CustomValidationRule,
  ValidationRequest,
  ValidationContext,
  DocumentInfo,
  FontInfo,
  ImageInfo,
  TableInfo,
  ValidationReport,
  ValidationSummary,
  ValidationFinding,
  ValidationPerformance,
  ValidationMetrics,
} from './ValidationTypes';

// ── Utility Functions ───────────────────────────────────────────
export {
  getQualityGrade,
  getGradeLabel,
  isValidationPassed,
  hasValidationWarnings,
  isValidationFailed,
  shouldRetryValidation,
  getValidationTypeLabel,
  getSeverityLabel,
} from './ValidationTypes';

// ── Validators ──────────────────────────────────────────────────
export { IntegrityValidator } from './IntegrityValidator';
export { LayoutValidator } from './LayoutValidator';
export { FontValidator } from './FontValidator';
export { TableValidator } from './TableValidator';
export { ImageValidator } from './ImageValidator';
export { MetadataValidator } from './MetadataValidator';
export { SecurityValidator } from './SecurityValidator';
export { ComplianceValidator } from './ComplianceValidator';
export { OCRValidator } from './OCRValidator';

// ── Pipeline ────────────────────────────────────────────────────
export { ValidationPipeline } from './ValidationPipeline';
export type { Validator } from './ValidationPipeline';

// ── Report ──────────────────────────────────────────────────────
export { ValidationReportGenerator } from './ValidationReport';

// ── Scoring ─────────────────────────────────────────────────────
export { ValidationScorer } from './ValidationScorer';

// ── Rules ───────────────────────────────────────────────────────
export { ValidationRulesEngine } from './ValidationRules';

// ── Metrics ─────────────────────────────────────────────────────
export { ValidationMetricsManager } from './ValidationMetrics';

// ── Events ──────────────────────────────────────────────────────
export { ValidationEventPublisher } from './ValidationEvents';
export type { ValidationEvent, ValidationEventHandler } from './ValidationEvents';
export { ValidationEventType } from './ValidationEvents';

// ── Logger ──────────────────────────────────────────────────────
export { ValidationLogger } from './ValidationLogger';
export type { ValidationLogEntry } from './ValidationLogger';
export { LogLevel } from './ValidationLogger';

// ── Main Engine ─────────────────────────────────────────────────
export { QualityValidationEngine } from './QualityValidationEngine';
