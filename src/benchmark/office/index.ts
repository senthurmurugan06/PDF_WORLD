// ============================================================
// Office Benchmark Module
// Exports for the Office-to-PDF fidelity benchmark
// ============================================================

export { discoverOfficeFiles, getDiscoverySummary } from './FileDiscovery'
export { convertOfficeFile } from './ConversionRunner'
export { validatePdfStructure } from './StructuralValidator'
export { comparePdfsVisually } from './VisualComparator'
export { generateReport, saveJsonReport, saveHtmlReport } from './ReportGenerator'

export type {
  OfficeBenchmarkConfig,
  OfficeFormat,
  DiscoveredFile,
  ConversionStatus,
  OfficeConversionResult,
  StructuralValidation,
  VisualComparison,
  PageSimilarityScore,
  PerformanceMetrics,
  OfficeBenchmarkReport,
  ReportMetadata,
  ReportSummary,
  FormatBreakdown,
  FormatStats,
  RegressionThresholds,
} from './OfficeBenchmarkTypes'

export { DEFAULT_REGRESSION_THRESHOLDS } from './OfficeBenchmarkTypes'
