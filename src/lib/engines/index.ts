/**
 * Engines Index - Exports all engine interfaces and implementations
 *
 * This module provides a centralized export point for all conversion engines,
 * font engines, layout engines, and validation engines.
 */

// Core conversion engine
export type {
  DocumentConversionEngine,
  EngineType,
  EngineCapabilities,
  ConversionProgressCallback,
  BaseConversionOptions,
  WordToPdfOptions,
  ExcelToPdfOptions,
  PowerPointToPdfOptions,
  PdfToWordOptions,
  PdfToPowerPointOptions,
  PdfToExcelOptions,
  ConversionValidationResult,
  ConversionValidationError,
  ConversionValidationWarning,
  ConversionPreview,
  ConversionPreviewMetadata,
  ConversionEngineFactory,
} from './conversion/conversionEngine';

// Engine implementations
export { ClientConversionEngine, createClientConversionEngine } from './conversion/clientEngine';
export { LocalOfficeConversionEngine, createLocalOfficeConversionEngine } from './conversion/localOfficeEngine';
export type { LocalOfficeConfig } from './conversion/localOfficeEngine';
export { CloudOfficeConversionEngine, createCloudOfficeConversionEngine } from './conversion/cloudOfficeEngine';
export type { CloudOfficeConfig, CloudProvider, CloudConversionJob } from './conversion/cloudOfficeEngine';

// Engine wrappers (caching + validation)
export { CachedConversionEngine, createCachedEngine } from './conversion/cachedEngine';
export { ValidatedConversionEngine, createValidatedEngine } from './conversion/validatedEngine';

// Engine registry and factory
export {
  ConversionEngineRegistry,
  getEngineRegistry,
  initializeEngineRegistry,
} from './conversion/engineRegistry';
export type { EngineSelectionCriteria, EngineHealthStatus } from './conversion/engineRegistry';

export {
  EngineFactory,
  getEngineFactory,
  initializeEngineFactory,
} from './conversion/engineFactory';
export type { EngineConfig } from './conversion/engineFactory';

// Font engine
export type {
  FontEngine,
  FontMetrics,
  GlyphMetrics,
  FontSubstitution,
  KerningPair,
  FontLoadingOptions,
  EmbeddedFont,
  FontEngineFactory,
} from './font/fontEngine';

export { ClientFontEngine, createClientFontEngine } from './font/clientFontEngine';

// Layout engine
export type {
  LayoutEngine,
  Point,
  Rect,
  PageDimensions,
  Margins,
  PaperSize,
  TextAlignment,
  ParagraphLayout,
  LineLayout,
  WordLayout,
  ParagraphSpacing,
  TableLayout,
  TableRowLayout,
  TableCellLayout,
  ImageLayout,
  PageBreak,
  LayoutEngineFactory,
} from './layout/layoutEngine';

export { PAPER_SIZES } from './layout/layoutEngine';
export { ClientLayoutEngine, createClientLayoutEngine } from './layout/clientLayoutEngine';

// Validation engine
export type {
  RenderValidationEngine,
  ValidationComparisonResult,
  PageComparisonData,
  MarginAccuracy,
  ObjectPosition,
  TextComparisonData,
  FontComparisonData,
  ValidationReport,
  ValidationIssue,
  ValidationOptions,
  RenderValidationEngineFactory,
} from './validation/renderValidation';

export { ClientRenderValidationEngine, createClientRenderValidationEngine } from './validation/clientRenderValidation';

// Quality validation
export {
  QualityValidationPipeline,
  createQualityValidationPipeline,
} from './conversion/validation/qualityValidation';
export type {
  ValidationConfig,
  ValidationLevel,
  ValidationResult,
  ValidationIssue as QualityValidationIssue,
  ValidationDetails,
} from './conversion/validation/qualityValidation';

// LibreOffice bridge server: removed — it returned placeholder
// documents for PDF->Word/Excel. Real conversions go through the
// Phase 52 conversion service (src/lib/conversionApi.ts).
export {
  createLibreOfficeConfig,
  validateLibreOfficeConfig,
  getDefaultCapabilities,
  DEFAULT_LIBREOFFICE_CONFIG,
  SETUP_INSTRUCTIONS,
} from './conversion/libreoffice/config';
export type {
  LibreOfficeServerConfig,
  LibreOfficeHealthStatus,
  LibreOfficeConversionStatus,
  LibreOfficeCapabilities,
} from './conversion/libreoffice/config';

// CloudConvert integration
export {
  CloudConvertClient,
  createCloudConvertClient,
  DEFAULT_CLOUDCONVERT_CONFIG,
} from './conversion/cloud/cloudConvert';
export type {
  CloudConvertConfig,
  CloudConvertJob,
  CloudConvertTask,
} from './conversion/cloud/cloudConvert';

// Conversion cache
export {
  ConversionCache,
  createConversionCache,
  generateFileHash,
  DEFAULT_CACHE_CONFIG,
} from './conversion/cache/conversionCache';
export type {
  ConversionCacheConfig,
  CacheStats,
} from './conversion/cache/conversionCache';

// Parallel conversion
export {
  ParallelConversionManager,
  createParallelConversionManager,
  DEFAULT_PARALLEL_CONFIG,
} from './conversion/parallel/parallelConversion';
export type {
  ParallelConversionJob,
  ParallelConversionConfig,
  ParallelConversionProgress,
} from './conversion/parallel/parallelConversion';
