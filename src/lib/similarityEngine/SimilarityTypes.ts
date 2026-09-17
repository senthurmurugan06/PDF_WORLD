/**
 * Similarity Types
 *
 * Core types and interfaces for the Enterprise Similarity Engine.
 */

// ── Similarity Status ───────────────────────────────────────────

/**
 * Comparison status
 */
export type ComparisonStatus = 'passed' | 'warning' | 'failed' | 'error';

/**
 * Quality grade
 */
export type QualityGrade = 'A+' | 'A' | 'B' | 'C' | 'D' | 'FAILED';

/**
 * Difference severity
 */
export type DifferenceSeverity = 'info' | 'warning' | 'error' | 'critical';

/**
 * Difference type
 */
export type DifferenceType =
  | 'missing_page'
  | 'added_page'
  | 'missing_image'
  | 'missing_table'
  | 'missing_text'
  | 'changed_font'
  | 'changed_margin'
  | 'broken_hyperlink'
  | 'metadata_change'
  | 'ocr_difference'
  | 'security_change'
  | 'layout_shift'
  | 'text_change'
  | 'format_change';

// ── Document Info ───────────────────────────────────────────────

/**
 * Document information for comparison
 */
export interface DocumentInfo {
  readonly fileId: string;
  readonly filename: string;
  readonly mimeType: string;
  readonly pageCount: number;
  readonly fileSize: number;
  readonly pageSize: PageSize;
  readonly orientation: 'portrait' | 'landscape';
  readonly isEncrypted: boolean;
  readonly isPdfA: boolean;
  readonly hasSignature: boolean;
  readonly hasOcrLayer: boolean;
  readonly metadata: DocumentMetadata;
  readonly fonts: ReadonlyArray<FontInfo>;
  readonly images: ReadonlyArray<ImageInfo>;
  readonly tables: ReadonlyArray<TableInfo>;
  readonly charts: ReadonlyArray<ChartInfo>;
  readonly bookmarks: ReadonlyArray<BookmarkInfo>;
  readonly hyperlinks: ReadonlyArray<HyperlinkInfo>;
  readonly headers: ReadonlyArray<HeaderFooterInfo>;
  readonly footers: ReadonlyArray<HeaderFooterInfo>;
  readonly annotations: ReadonlyArray<AnnotationInfo>;
  readonly security: SecurityInfo;
  readonly accessibility: AccessibilityInfo;
}

/**
 * Page size
 */
export interface PageSize {
  readonly width: number;
  readonly height: number;
  readonly unit: 'pt' | 'mm' | 'in';
}

/**
 * Document metadata
 */
export interface DocumentMetadata {
  readonly title: string | null;
  readonly author: string | null;
  readonly subject: string | null;
  readonly keywords: ReadonlyArray<string>;
  readonly language: string | null;
  readonly creator: string | null;
  readonly producer: string | null;
  readonly creationDate: Date | null;
  readonly modificationDate: Date | null;
  readonly customProperties: Record<string, unknown>;
}

/**
 * Font information
 */
export interface FontInfo {
  readonly name: string;
  readonly family: string;
  readonly size: number;
  readonly weight: number;
  readonly style: string;
  readonly color: string;
  readonly isEmbedded: boolean;
  readonly isSubset: boolean;
  readonly encoding: string;
  readonly characterWidth: number;
  readonly kerning: number;
}

/**
 * Image information
 */
export interface ImageInfo {
  readonly id: string;
  readonly width: number;
  readonly height: number;
  readonly resolution: number;
  readonly format: string;
  readonly hasTransparency: boolean;
  readonly rotation: number;
  readonly position: { readonly x: number; readonly y: number };
  readonly compression: string;
  readonly colorProfile: string;
}

/**
 * Table information
 */
export interface TableInfo {
  readonly id: string;
  readonly rows: number;
  readonly columns: number;
  readonly hasMergedCells: boolean;
  readonly hasBorders: boolean;
  readonly alignment: string;
  readonly cellCount: number;
  readonly cells: ReadonlyArray<TableCell>;
}

/**
 * Table cell
 */
export interface TableCell {
  readonly row: number;
  readonly column: number;
  readonly content: string;
  readonly alignment: string;
  readonly backgroundColor: string | null;
  readonly textColor: string | null;
}

/**
 * Chart information
 */
export interface ChartInfo {
  readonly id: string;
  readonly type: string;
  readonly series: number;
  readonly labels: ReadonlyArray<string>;
  readonly colors: ReadonlyArray<string>;
  readonly hasAxes: boolean;
  readonly hasLegend: boolean;
  readonly position: { readonly x: number; readonly y: number };
}

/**
 * Bookmark information
 */
export interface BookmarkInfo {
  readonly id: string;
  readonly title: string;
  readonly level: number;
  readonly destination: string;
}

/**
 * Hyperlink information
 */
export interface HyperlinkInfo {
  readonly id: string;
  readonly url: string;
  readonly text: string;
  readonly position: { readonly x: number; readonly y: number };
  readonly isValid: boolean;
}

/**
 * Header/footer information
 */
export interface HeaderFooterInfo {
  readonly id: string;
  readonly text: string;
  readonly alignment: string;
  readonly fontSize: number;
  readonly fontFamily: string;
}

/**
 * Annotation information
 */
export interface AnnotationInfo {
  readonly id: string;
  readonly type: string;
  readonly content: string;
  readonly position: { readonly x: number; readonly y: number };
  readonly author: string;
  readonly createdAt: Date;
}

/**
 * Security information
 */
export interface SecurityInfo {
  readonly isEncrypted: boolean;
  readonly encryptionLevel: string | null;
  readonly hasPasswordProtection: boolean;
  readonly hasDigitalSignature: boolean;
  readonly permissions: ReadonlyArray<string>;
}

/**
 * Accessibility information
 */
export interface AccessibilityInfo {
  readonly hasTagStructure: boolean;
  readonly hasAlternateText: boolean;
  readonly hasReadingOrder: boolean;
  readonly hasLanguageDeclaration: boolean;
  readonly accessibilityIssues: ReadonlyArray<string>;
}

// ── Comparison Results ──────────────────────────────────────────

/**
 * Comparison result
 */
export interface ComparisonResult {
  readonly comparisonId: string;
  readonly originalFileId: string;
  readonly convertedFileId: string;
  readonly status: ComparisonStatus;
  readonly overallSimilarity: number;
  readonly qualityGrade: QualityGrade;
  readonly layoutSimilarity: number;
  readonly textSimilarity: number;
  readonly fontSimilarity: number;
  readonly tableSimilarity: number;
  readonly imageSimilarity: number;
  readonly chartSimilarity: number;
  readonly metadataSimilarity: number;
  readonly ocrSimilarity: number;
  readonly accessibilitySimilarity: number;
  readonly securitySimilarity: number;
  readonly differences: ReadonlyArray<Difference>;
  readonly recommendations: ReadonlyArray<string>;
  readonly recommendedRetry: boolean;
  readonly recommendedEngine: string | null;
  readonly comparisonDuration: number;
  readonly timestamp: Date;
  readonly comparatorResults: ReadonlyArray<ComparatorResult>;
}

/**
 * Difference
 */
export interface Difference {
  readonly differenceId: string;
  readonly type: DifferenceType;
  readonly severity: DifferenceSeverity;
  readonly description: string;
  readonly originalValue: unknown;
  readonly convertedValue: unknown;
  readonly page: number | null;
  readonly position: { readonly x: number; readonly y: number; readonly width: number; readonly height: number } | null;
  readonly confidence: number;
}

/**
 * Comparator result
 */
export interface ComparatorResult {
  readonly comparatorType: string;
  readonly similarity: number;
  readonly differences: ReadonlyArray<Difference>;
  readonly duration: number;
  readonly passed: boolean;
}

// ── Comparison Configuration ────────────────────────────────────

/**
 * Comparison configuration
 */
export interface ComparisonConfiguration {
  readonly enabledComparators: ReadonlyArray<string>;
  readonly thresholds: SimilarityThresholds;
  readonly weights: SimilarityWeights;
  readonly maxComparisonTimeMs: number;
  readonly retryThreshold: number;
  readonly recommendedEngineThreshold: number;
}

/**
 * Similarity thresholds
 */
export interface SimilarityThresholds {
  readonly overall: number;
  readonly layout: number;
  readonly text: number;
  readonly font: number;
  readonly table: number;
  readonly image: number;
  readonly chart: number;
  readonly metadata: number;
  readonly ocr: number;
  readonly accessibility: number;
  readonly security: number;
}

/**
 * Similarity weights
 */
export interface SimilarityWeights {
  readonly layout: number;
  readonly text: number;
  readonly font: number;
  readonly table: number;
  readonly image: number;
  readonly chart: number;
  readonly metadata: number;
  readonly ocr: number;
  readonly accessibility: number;
  readonly security: number;
}

// ── Comparison Request ──────────────────────────────────────────

/**
 * Comparison request
 */
export interface ComparisonRequest {
  readonly originalFileId: string;
  readonly convertedFileId: string;
  readonly originalDocument: DocumentInfo;
  readonly convertedDocument: DocumentInfo;
  readonly engineUsed: string;
  readonly operation: string;
  readonly comparators?: ReadonlyArray<string>;
}

// ── Difference Map ──────────────────────────────────────────────

/**
 * Difference map
 */
export interface DifferenceMap {
  readonly mapId: string;
  readonly comparisonId: string;
  readonly pageCount: number;
  readonly pages: ReadonlyArray<PageDifferenceMap>;
  readonly changeSummary: ChangeSummary;
  readonly generatedAt: Date;
}

/**
 * Page difference map
 */
export interface PageDifferenceMap {
  readonly pageNumber: number;
  readonly regions: ReadonlyArray<DifferenceRegion>;
  readonly heatmapData: ReadonlyArray<HeatmapPoint>;
  readonly differenceCount: number;
  readonly severityScore: number;
}

/**
 * Difference region
 */
export interface DifferenceRegion {
  readonly regionId: string;
  readonly boundingBox: { readonly x: number; readonly y: number; readonly width: number; readonly height: number };
  readonly type: DifferenceType;
  readonly severity: DifferenceSeverity;
  readonly confidence: number;
}

/**
 * Heatmap point
 */
export interface HeatmapPoint {
  readonly x: number;
  readonly y: number;
  readonly intensity: number;
}

/**
 * Change summary
 */
export interface ChangeSummary {
  readonly totalChanges: number;
  readonly criticalChanges: number;
  readonly errorChanges: number;
  readonly warningChanges: number;
  readonly infoChanges: number;
  readonly changesByType: Record<DifferenceType, number>;
  readonly changesByPage: ReadonlyArray<{ readonly page: number; readonly count: number }>;
}

// ── Trend Analysis ──────────────────────────────────────────────

/**
 * Trend data
 */
export interface TrendData {
  readonly averageSimilarity: number;
  readonly enginePerformance: ReadonlyArray<EnginePerformanceTrend>;
  readonly operationPerformance: ReadonlyArray<OperationPerformanceTrend>;
  readonly historicalTrends: ReadonlyArray<HistoricalTrend>;
  readonly similarityDistribution: SimilarityDistribution;
  readonly failurePatterns: ReadonlyArray<FailurePattern>;
}

/**
 * Engine performance trend
 */
export interface EnginePerformanceTrend {
  readonly engine: string;
  readonly averageSimilarity: number;
  readonly totalComparisons: number;
  readonly successRate: number;
  readonly trend: 'improving' | 'stable' | 'declining';
}

/**
 * Operation performance trend
 */
export interface OperationPerformanceTrend {
  readonly operation: string;
  readonly averageSimilarity: number;
  readonly totalComparisons: number;
  readonly successRate: number;
  readonly trend: 'improving' | 'stable' | 'declining';
}

/**
 * Historical trend
 */
export interface HistoricalTrend {
  readonly date: Date;
  readonly averageSimilarity: number;
  readonly comparisonCount: number;
}

/**
 * Similarity distribution
 */
export interface SimilarityDistribution {
  readonly aPlus: number;
  readonly a: number;
  readonly b: number;
  readonly c: number;
  readonly d: number;
  readonly failed: number;
}

/**
 * Failure pattern
 */
export interface FailurePattern {
  readonly pattern: string;
  readonly count: number;
  readonly percentage: number;
  readonly engines: ReadonlyArray<string>;
  readonly operations: ReadonlyArray<string>;
}

// ── Events ──────────────────────────────────────────────────────

/**
 * Similarity event type
 */
export type SimilarityEventType =
  | 'comparison_started'
  | 'comparison_completed'
  | 'similarity_calculated'
  | 'similarity_below_threshold'
  | 'engine_recommendation_generated';

/**
 * Similarity event
 */
export interface SimilarityEvent {
  readonly type: SimilarityEventType;
  readonly comparisonId: string;
  readonly timestamp: Date;
  readonly data: Record<string, unknown>;
}

// ── Metrics ─────────────────────────────────────────────────────

/**
 * Similarity metrics
 */
export interface SimilarityMetrics {
  readonly timestamp: Date;
  readonly totalComparisons: number;
  readonly passedComparisons: number;
  readonly warningComparisons: number;
  readonly failedComparisons: number;
  readonly errorComparisons: number;
  readonly averageSimilarity: number;
  readonly averageComparisonTime: number;
  readonly passRate: number;
  readonly failureRate: number;
  readonly commonDifferences: ReadonlyArray<{ readonly type: string; readonly count: number }>;
  readonly averageLayoutSimilarity: number;
  readonly averageTextSimilarity: number;
  readonly averageFontSimilarity: number;
}

// ── Utility Functions ───────────────────────────────────────────

/**
 * Get quality grade from similarity score
 */
export function getQualityGrade(similarity: number): QualityGrade {
  if (similarity >= 98) return 'A+';
  if (similarity >= 95) return 'A';
  if (similarity >= 90) return 'B';
  if (similarity >= 80) return 'C';
  if (similarity >= 70) return 'D';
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
 * Check if comparison passed
 */
export function isComparisonPassed(result: ComparisonResult): boolean {
  return result.status === 'passed';
}

/**
 * Check if comparison has warnings
 */
export function hasComparisonWarnings(result: ComparisonResult): boolean {
  return result.differences.some(d => d.severity === 'warning');
}

/**
 * Check if comparison failed
 */
export function isComparisonFailed(result: ComparisonResult): boolean {
  return result.status === 'failed';
}

/**
 * Should retry comparison
 */
export function shouldRetryComparison(result: ComparisonResult): boolean {
  return result.recommendedRetry;
}

/**
 * Get difference type label
 */
export function getDifferenceTypeLabel(type: DifferenceType): string {
  const labels: Record<DifferenceType, string> = {
    missing_page: 'Missing Page',
    added_page: 'Added Page',
    missing_image: 'Missing Image',
    missing_table: 'Missing Table',
    missing_text: 'Missing Text',
    changed_font: 'Changed Font',
    changed_margin: 'Changed Margin',
    broken_hyperlink: 'Broken Hyperlink',
    metadata_change: 'Metadata Change',
    ocr_difference: 'OCR Difference',
    security_change: 'Security Change',
    layout_shift: 'Layout Shift',
    text_change: 'Text Change',
    format_change: 'Format Change',
  };
  return labels[type];
}

/**
 * Get severity label
 */
export function getSeverityLabel(severity: DifferenceSeverity): string {
  const labels: Record<DifferenceSeverity, string> = {
    info: 'Info',
    warning: 'Warning',
    error: 'Error',
    critical: 'Critical',
  };
  return labels[severity];
}
