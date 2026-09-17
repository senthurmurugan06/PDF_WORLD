// ============================================================
// Enterprise Benchmark & Quality Validation Framework
// Exports for the benchmark system
// ============================================================

export { SimilarityCalculator } from './SimilarityCalculator'
export { RegressionAnalyzer } from './RegressionAnalyzer'
export { PerformanceAnalyzer } from './PerformanceAnalyzer'
export { QualityValidator } from './QualityValidator'
export { BenchmarkRunner, createBenchmarkRunner } from './BenchmarkRunner'
export { BenchmarkReporter } from './BenchmarkReporter'

// Types
export type {
  BenchmarkDocumentType,
  DocumentCategory,
  BenchmarkDocument,
  DocumentMetadata,
  ExpectedOutputs,
  ExpectedMetadata,
  ExpectedLayout,
  ExpectedFonts,
  ExpectedImages,
  BenchmarkResult,
  BenchmarkStatus,
  ConversionBenchmarkResult,
  SimilarityBenchmarkResult,
  PerformanceBenchmarkResult,
  QualityBenchmarkResult,
  QualityDetail,
  RegressionBenchmarkResult,
  RegressionType,
  RegressionSeverity,
  RegressionDetail,
  BenchmarkConfig,
  SimilarityThresholds,
  PerformanceThresholds,
  RegressionDetectionConfig,
  BenchmarkReport,
  BenchmarkSummary,
  EngineBenchmarkSummary,
  DocumentBenchmarkSummary,
  EngineDocumentResult,
  TrendData,
  BenchmarkEventType,
  BenchmarkEvent,
  SimilarityComparison,
  PerformanceComparison,
  RegressionBaseline,
} from './BenchmarkTypes'

export type {
  RegressionConfig,
} from './RegressionAnalyzer'

export type {
  PerformanceConfig,
} from './PerformanceAnalyzer'

export type {
  QualityThresholds,
  QualityThreshold,
} from './QualityValidator'

export type {
  BenchmarkRunnerConfig,
} from './BenchmarkRunner'
