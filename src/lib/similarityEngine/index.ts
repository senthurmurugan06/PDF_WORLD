/**
 * Similarity Engine Module
 *
 * Enterprise similarity engine for comparing original and converted documents.
 */

// ── Types ───────────────────────────────────────────────────────
export type {
  ComparisonStatus,
  QualityGrade,
  DifferenceSeverity,
  DifferenceType,
  DocumentInfo,
  PageSize,
  DocumentMetadata,
  FontInfo,
  ImageInfo,
  TableInfo,
  TableCell,
  ChartInfo,
  BookmarkInfo,
  HyperlinkInfo,
  HeaderFooterInfo,
  AnnotationInfo,
  SecurityInfo,
  AccessibilityInfo,
  ComparisonResult,
  Difference,
  ComparatorResult,
  ComparisonConfiguration,
  SimilarityThresholds,
  SimilarityWeights,
  ComparisonRequest,
  DifferenceMap,
  PageDifferenceMap,
  DifferenceRegion,
  HeatmapPoint,
  ChangeSummary,
  TrendData,
  EnginePerformanceTrend,
  OperationPerformanceTrend,
  HistoricalTrend,
  SimilarityDistribution,
  FailurePattern,
  SimilarityMetrics,
} from './SimilarityTypes';

// ── Utility Functions ───────────────────────────────────────────
export {
  getQualityGrade,
  getGradeLabel,
  isComparisonPassed,
  hasComparisonWarnings,
  isComparisonFailed,
  shouldRetryComparison,
  getDifferenceTypeLabel,
  getSeverityLabel,
} from './SimilarityTypes';

// ── Comparators ─────────────────────────────────────────────────
export { LayoutComparator } from './LayoutComparator';
export { TextComparator } from './TextComparator';
export { FontComparator } from './FontComparator';
export { TableComparator } from './TableComparator';
export { ImageComparator } from './ImageComparator';
export { ChartComparator } from './ChartComparator';
export { MetadataComparator } from './MetadataComparator';
export { OCRComparator } from './OCRComparator';

// ── Pipeline ────────────────────────────────────────────────────
export { ComparisonPipeline } from './ComparisonPipeline';
export type { Comparator } from './ComparisonPipeline';

// ── Difference Detection ────────────────────────────────────────
export { DifferenceDetector } from './DifferenceDetector';

// ── Difference Map ──────────────────────────────────────────────
export { DifferenceMapGenerator } from './DifferenceMapGenerator';

// ── Scoring ─────────────────────────────────────────────────────
export { SimilarityScorer } from './SimilarityScorer';

// ── Report ──────────────────────────────────────────────────────
export { SimilarityReportGenerator } from './SimilarityReport';
export type {
  SimilarityReport,
  SimilaritySummary,
  SimilarityFinding,
  SimilarityPerformance,
} from './SimilarityReport';

// ── Trend Analysis ──────────────────────────────────────────────
export { TrendAnalyzer } from './TrendAnalyzer';

// ── Events ──────────────────────────────────────────────────────
export { SimilarityEventPublisher } from './SimilarityEvents';
export type { SimilarityEvent, SimilarityEventHandler } from './SimilarityEvents';
export { SimilarityEventType } from './SimilarityEvents';

// ── Logger ──────────────────────────────────────────────────────
export { SimilarityLogger } from './SimilarityLogger';
export type { SimilarityLogEntry } from './SimilarityLogger';
export { LogLevel } from './SimilarityLogger';

// ── Main Engine ─────────────────────────────────────────────────
export { SimilarityEngine } from './SimilarityEngine';
