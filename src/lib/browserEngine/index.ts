// ============================================================
// Browser Engine - Barrel Exports
// Production-ready browser-based document conversion engines
// ============================================================

export { WordToPdfEngine } from "./WordToPdfEngine"
export { ExcelToPdfEngine } from "./ExcelToPdfEngine"
export { PowerPointToPdfEngine } from "./PowerPointToPdfEngine"
export type { UnsupportedFeatureReport } from "./PowerPointToPdfEngine"
export { FontManager } from "./FontManager"
export { ImageManager } from "./ImageManager"
export { LayoutEngine } from "./LayoutEngine"
export { FeatureDetector } from "./FeatureDetector"
export { MemoryOptimizer } from "./MemoryOptimizer"
export { ErrorDetector } from "./ErrorDetector"
export { PdfValidator } from "./PdfValidator"

export type {
  ConversionOptions,
  ConversionResult,
  ConversionMetadata,
  FeatureSupport,
  DocumentFeatures,
  ParsedElement,
  PageConfig,
  FontMetrics,
  ImageInfo,
  TableInfo,
  TableCellInfo,
  TableBorder,
  WorksheetInfo,
  MergedCellInfo,
  SlideInfo,
  SlideBackground,
  SlideGradient,
  SlideGradientStop,
  SlidePattern,
  SlidePicture,
  SlideElement,
  SlideText,
  SlideTextRun,
  SlideParagraphProperties,
  SlideSpacing,
  SlideBullet,
  SlideNumbering,
  SlideImage,
  SlideShape,
  SlideFill,
  SlideLine,
  SlideArrow,
  SlideShadow,
  SlideReflection,
  SlideGlow,
  SlideSoftEdge,
  SlideBevel,
  SlideThreeD,
  SlideThreeDRotation,
  SlideChart,
  SlideChartData,
  SlideChartDataset,
  SlideChartLegend,
  SlideChartAxes,
  SlideChartAxis,
  SlideTable,
  SlideTableRow,
  SlideTableCell,
  SlideSmartArt,
  SlideSmartArtNode,
  SlideVideo,
  SlideAudio,
  SlideOle,
  SlideHyperlink,
  SlideGroup,
  SlideConnector,
  SlideFreeform,
  SlideFreeformPoint,
  SlidePlaceholder,
  SlideDate,
  SlideSlideNumber,
  SlideFooter,
  SlideHeader,
  SlidePageNumber,
} from "./EngineTypes"

export type {
  LayoutConfig,
  TextBlock,
  MeasuredLine,
  MeasuredBlock,
  LayoutBox,
  PageInfo,
  CellLayout,
  ImageLayout,
} from "./LayoutEngine"

export type { FontFamilyInfo } from "./FontManager"
export type { ImageData, ImageOptions } from "./ImageManager"
export type { MemoryStats } from "./MemoryOptimizer"
export type { ConversionError, ValidationResult } from "./ErrorDetector"
export type { PdfValidationResult } from "./PdfValidator"
