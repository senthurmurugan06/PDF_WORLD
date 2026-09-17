/**
 * Validation Types
 *
 * Core types and interfaces for the Enterprise Quality Validation Engine.
 */

// ── Validation Status ───────────────────────────────────────────

/**
 * Validation status
 */
export type ValidationStatus = 'passed' | 'warning' | 'failed' | 'error';

/**
 * Quality grade
 */
export type QualityGrade = 'A+' | 'A' | 'B' | 'C' | 'D' | 'FAILED';

/**
 * Validation type
 */
export type ValidationType =
  | 'integrity'
  | 'layout'
  | 'page'
  | 'font'
  | 'table'
  | 'image'
  | 'chart'
  | 'header_footer'
  | 'hyperlink'
  | 'bookmark'
  | 'metadata'
  | 'ocr'
  | 'form'
  | 'annotation'
  | 'security'
  | 'signature'
  | 'pdfa'
  | 'accessibility'
  | 'language';

/**
 * Issue severity
 */
export type IssueSeverity = 'info' | 'warning' | 'error' | 'critical';

// ── Validation Result ───────────────────────────────────────────

/**
 * Validation result
 */
export interface ValidationResult {
  readonly validationId: string;
  readonly fileId: string;
  readonly jobId: string | null;
  readonly status: ValidationStatus;
  readonly overallScore: number;
  readonly qualityGrade: QualityGrade;
  readonly layoutScore: number;
  readonly textScore: number;
  readonly fontScore: number;
  readonly tableScore: number;
  readonly imageScore: number;
  readonly metadataScore: number;
  readonly ocrScore: number;
  readonly securityScore: number;
  readonly complianceScore: number;
  readonly warnings: ReadonlyArray<ValidationIssue>;
  readonly errors: ReadonlyArray<ValidationIssue>;
  readonly recommendations: ReadonlyArray<string>;
  readonly shouldRetry: boolean;
  readonly recommendedEngine: string | null;
  readonly validationDuration: number;
  readonly timestamp: Date;
  readonly validatorResults: ReadonlyArray<ValidatorResult>;
}

/**
 * Validation issue
 */
export interface ValidationIssue {
  readonly issueId: string;
  readonly type: ValidationType;
  readonly severity: IssueSeverity;
  readonly code: string;
  readonly message: string;
  readonly details: Record<string, unknown>;
  readonly timestamp: Date;
}

/**
 * Validator result
 */
export interface ValidatorResult {
  readonly validatorType: ValidationType;
  readonly status: ValidationStatus;
  readonly score: number;
  readonly issues: ReadonlyArray<ValidationIssue>;
  readonly duration: number;
  readonly passed: boolean;
}

// ── Validation Configuration ────────────────────────────────────

/**
 * Validation configuration
 */
export interface ValidationConfiguration {
  readonly enabledValidators: ReadonlyArray<ValidationType>;
  readonly thresholds: QualityThresholds;
  readonly scoringWeights: ScoringWeights;
  readonly rules: ValidationRuleConfig;
  readonly maxValidationTimeMs: number;
  readonly retryThreshold: number;
  readonly recommendedEngineThreshold: number;
}

/**
 * Quality thresholds
 */
export interface QualityThresholds {
  readonly overall: number;
  readonly layout: number;
  readonly font: number;
  readonly table: number;
  readonly image: number;
  readonly metadata: number;
  readonly ocr: number;
  readonly security: number;
  readonly compliance: number;
}

/**
 * Scoring weights
 */
export interface ScoringWeights {
  readonly layout: number;
  readonly text: number;
  readonly font: number;
  readonly table: number;
  readonly image: number;
  readonly metadata: number;
  readonly ocr: number;
  readonly security: number;
  readonly compliance: number;
}

/**
 * Validation rule configuration
 */
export interface ValidationRuleConfig {
  readonly immediateFailRules: ReadonlyArray<string>;
  readonly warningRules: ReadonlyArray<string>;
  readonly customRules: ReadonlyArray<CustomValidationRule>;
}

/**
 * Custom validation rule
 */
export interface CustomValidationRule {
  readonly ruleId: string;
  readonly name: string;
  readonly description: string;
  readonly type: ValidationType;
  readonly condition: string;
  readonly severity: IssueSeverity;
  readonly enabled: boolean;
}

// ── Validation Request ──────────────────────────────────────────

/**
 * Validation request
 */
export interface ValidationRequest {
  readonly fileId: string;
  readonly jobId: string | null;
  readonly fileData: Uint8Array;
  readonly filename: string;
  readonly mimeType: string;
  readonly expectedMimeType?: string;
  readonly expectedPageCount?: number;
  readonly expectedFileSize?: number;
  readonly originalFileId?: string;
  readonly validationTypes?: ReadonlyArray<ValidationType>;
}

/**
 * Validation context
 */
export interface ValidationContext {
  readonly validationId: string;
  readonly fileId: string;
  readonly jobId: string | null;
  readonly filename: string;
  readonly mimeType: string;
  readonly fileData: Uint8Array;
  readonly fileSize: number;
  readonly startTime: Date;
  readonly config: ValidationConfiguration;
}

// ── Document Info ───────────────────────────────────────────────

/**
 * Document info
 */
export interface DocumentInfo {
  readonly pageCount: number;
  readonly pageSize: { readonly width: number; readonly height: number };
  readonly orientation: 'portrait' | 'landscape';
  readonly isEncrypted: boolean;
  readonly isPdfA: boolean;
  readonly hasSignature: boolean;
  readonly hasOcrLayer: boolean;
  readonly metadata: Record<string, unknown>;
  readonly fonts: ReadonlyArray<FontInfo>;
  readonly images: ReadonlyArray<ImageInfo>;
  readonly tables: ReadonlyArray<TableInfo>;
  readonly bookmarks: ReadonlyArray<string>;
  readonly hyperlinks: ReadonlyArray<string>;
}

/**
 * Font info
 */
export interface FontInfo {
  readonly name: string;
  readonly family: string;
  readonly size: number;
  readonly isEmbedded: boolean;
  readonly isSubset: boolean;
  readonly encoding: string;
}

/**
 * Image info
 */
export interface ImageInfo {
  readonly id: string;
  readonly width: number;
  readonly height: number;
  readonly resolution: number;
  readonly format: string;
  readonly hasTransparency: boolean;
}

/**
 * Table info
 */
export interface TableInfo {
  readonly id: string;
  readonly rows: number;
  readonly columns: number;
  readonly hasMergedCells: boolean;
  readonly hasHeaders: boolean;
  readonly cellCount: number;
}

// ── Validation Report ───────────────────────────────────────────

/**
 * Validation report
 */
export interface ValidationReport {
  readonly reportId: string;
  readonly validationId: string;
  readonly fileId: string;
  readonly jobId: string | null;
  readonly generatedAt: Date;
  readonly summary: ValidationSummary;
  readonly findings: ReadonlyArray<ValidationFinding>;
  readonly performance: ValidationPerformance;
  readonly recommendations: ReadonlyArray<string>;
}

/**
 * Validation summary
 */
export interface ValidationSummary {
  readonly totalChecks: number;
  readonly passedChecks: number;
  readonly failedChecks: number;
  readonly warningChecks: number;
  readonly overallScore: number;
  readonly qualityGrade: QualityGrade;
  readonly status: ValidationStatus;
}

/**
 * Validation finding
 */
export interface ValidationFinding {
  readonly findingId: string;
  readonly type: ValidationType;
  readonly severity: IssueSeverity;
  readonly title: string;
  readonly description: string;
  readonly location: string | null;
  readonly recommendation: string | null;
}

/**
 * Validation performance
 */
export interface ValidationPerformance {
  readonly totalDuration: number;
  readonly validatorDurations: Record<ValidationType, number>;
  readonly memoryUsed: number;
}

// ── Events ──────────────────────────────────────────────────────

/**
 * Validation event type
 */
export type ValidationEventType =
  | 'validation_started'
  | 'validation_completed'
  | 'validation_passed'
  | 'validation_warning'
  | 'validation_failed'
  | 'quality_threshold_exceeded';

/**
 * Validation event
 */
export interface ValidationEvent {
  readonly type: ValidationEventType;
  readonly validationId: string;
  readonly fileId: string;
  readonly jobId: string | null;
  readonly timestamp: Date;
  readonly data: Record<string, unknown>;
}

// ── Metrics ─────────────────────────────────────────────────────

/**
 * Validation metrics
 */
export interface ValidationMetrics {
  readonly timestamp: Date;
  readonly totalValidations: number;
  readonly passedValidations: number;
  readonly warningValidations: number;
  readonly failedValidations: number;
  readonly errorValidations: number;
  readonly averageScore: number;
  readonly averageValidationTime: number;
  readonly passRate: number;
  readonly failureRate: number;
  readonly commonFailureReasons: ReadonlyArray<{ readonly reason: string; readonly count: number }>;
  readonly averageLayoutScore: number;
  readonly averageFontScore: number;
  readonly averageOcrScore: number;
}

// ── Utility Functions ───────────────────────────────────────────

/**
 * Get quality grade from score
 */
export function getQualityGrade(score: number): QualityGrade {
  if (score >= 98) return 'A+';
  if (score >= 95) return 'A';
  if (score >= 90) return 'B';
  if (score >= 80) return 'C';
  if (score >= 70) return 'D';
  return 'FAILED';
}

/**
 * Get grade label
 */
export function getGradeLabel(grade: QualityGrade): string {
  const labels: Record<QualityGrade, string> = {
    'A+': 'Exceptional',
    A: 'Excellent',
    B: 'Good',
    C: 'Acceptable',
    D: 'Poor',
    FAILED: 'Failed',
  };
  return labels[grade];
}

/**
 * Check if validation passed
 */
export function isValidationPassed(result: ValidationResult): boolean {
  return result.status === 'passed';
}

/**
 * Check if validation has warnings
 */
export function hasValidationWarnings(result: ValidationResult): boolean {
  return result.warnings.length > 0;
}

/**
 * Check if validation failed
 */
export function isValidationFailed(result: ValidationResult): boolean {
  return result.status === 'failed';
}

/**
 * Should retry validation
 */
export function shouldRetryValidation(result: ValidationResult): boolean {
  return result.shouldRetry;
}

/**
 * Get validation type label
 */
export function getValidationTypeLabel(type: ValidationType): string {
  const labels: Record<ValidationType, string> = {
    integrity: 'Integrity',
    layout: 'Layout',
    page: 'Page',
    font: 'Font',
    table: 'Table',
    image: 'Image',
    chart: 'Chart',
    header_footer: 'Header/Footer',
    hyperlink: 'Hyperlink',
    bookmark: 'Bookmark',
    metadata: 'Metadata',
    ocr: 'OCR',
    form: 'Form',
    annotation: 'Annotation',
    security: 'Security',
    signature: 'Signature',
    pdfa: 'PDF/A',
    accessibility: 'Accessibility',
    language: 'Language',
  };
  return labels[type];
}

/**
 * Get severity label
 */
export function getSeverityLabel(severity: IssueSeverity): string {
  const labels: Record<IssueSeverity, string> = {
    info: 'Info',
    warning: 'Warning',
    error: 'Error',
    critical: 'Critical',
  };
  return labels[severity];
}
