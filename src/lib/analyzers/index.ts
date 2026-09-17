/**
 * Document Analyzer - Central Exports
 *
 * Provides the complete Document Analyzer Service API.
 */

// Types
export type {
  SupportedFileType,
  FileCategory,
  ConversionEngineType,
  DocumentFeatures,
  DocumentMetadata,
  PageSize,
  DocumentStatistics,
  LanguageInfo,
  DetectedLanguage,
  ComplexityAnalysis,
  ComplexityFactor,
  EngineCompatibility,
  EngineCapability,
  AnalysisWarning,
  DocumentAnalysis,
  DocumentAnalyzer,
  AnalyzerConfig,
  AnalysisProgress,
  AnalysisProgressCallback,
} from './types';

export { DEFAULT_ANALYZER_CONFIG } from './types';

// Factory
export {
  AnalyzerFactory,
  createAnalyzerFactory,
  getAnalyzerFactory,
  analyzeDocument,
} from './analyzerFactory';

// Individual analyzers
export { PDFAnalyzer, createPDFAnalyzer } from './pdf/pdfAnalyzer';
export { WordAnalyzer, createWordAnalyzer } from './word/wordAnalyzer';
export { ExcelAnalyzer, createExcelAnalyzer } from './excel/excelAnalyzer';
export { PowerPointAnalyzer, createPowerPointAnalyzer } from './powerpoint/powerpointAnalyzer';
export { ImageAnalyzer, createImageAnalyzer } from './image/imageAnalyzer';
export { HtmlAnalyzer, createHtmlAnalyzer } from './html/htmlAnalyzer';

// Shared utilities
export {
  getMimeType,
  getFileCategory,
  getSupportedFileType,
  extractBasicMetadata,
  detectPageSize,
  detectOrientation,
  formatFileSize,
} from './shared/metadataExtractor';

export {
  calculateTextStatistics,
  calculatePageStatistics,
  mergeStatistics,
} from './shared/statisticsCalculator';

export { detectLanguage, guessLanguageFromMetadata } from './shared/languageDetector';
export { calculateComplexity, createMinimalComplexity } from './shared/complexityCalculator';
export { analyzeEngineCompatibility } from './compatibility/engineCompatibilityAnalyzer';
