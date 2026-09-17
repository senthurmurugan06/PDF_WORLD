// ============================================================
// Feature Detection Types
// Type definitions for Office Feature Detection Engine
// ============================================================

export type OfficeDocumentType = "docx" | "xlsx" | "pptx" | "odt" | "ods" | "odp"

export type FeatureClassification = "SUPPORTED" | "PARTIALLY_SUPPORTED" | "UNSUPPORTED" | "UNKNOWN"

export type ComplexityLevel = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL"

export type EngineRecommendation =
  | "Browser"
  | "LibreOffice"
  | "MicrosoftOffice"
  | "OnlyOffice"
  | "CloudAPI"
  | "AI"

export type Severity = "INFO" | "LOW" | "MEDIUM" | "HIGH" | "CRITICAL"

// ============================================================
// Word Features
// ============================================================

export interface WordFeatures {
  readonly paragraphs: boolean
  readonly sections: boolean
  readonly pageBreaks: boolean
  readonly columns: boolean
  readonly headers: boolean
  readonly footers: boolean
  readonly footnotes: boolean
  readonly endnotes: boolean
  readonly bookmarks: boolean
  readonly hyperlinks: boolean
  readonly tables: boolean
  readonly mergedCells: boolean
  readonly nestedTables: boolean
  readonly images: boolean
  readonly floatingImages: boolean
  readonly textBoxes: boolean
  readonly shapes: boolean
  readonly drawingMlObjects: boolean
  readonly smartArt: boolean
  readonly charts: boolean
  readonly equations: boolean
  readonly comments: boolean
  readonly trackChanges: boolean
  readonly contentControls: boolean
  readonly customStyles: boolean
  readonly embeddedFonts: boolean
  readonly themes: boolean
  readonly watermarks: boolean
  readonly backgroundImages: boolean
  readonly rtlLanguages: boolean
  readonly unicode: boolean
  readonly macros: boolean
  readonly documentProtection: boolean
  readonly MathML: boolean
  readonly glossary: boolean
  readonly bibliography: boolean
  readonly tableOfContents: boolean
  readonly index: boolean
  readonly numberedLists: boolean
  readonly bulletedLists: boolean
  readonly textAlignment: boolean
  readonly paragraphSpacing: boolean
  readonly lineSpacing: boolean
  readonly indentation: boolean
  readonly borders: boolean
  readonly shading: boolean
  readonly cellPadding: boolean
  readonly cellVerticalAlignment: boolean
  readonly textWrapping: boolean
  readonly repeatTableHeaders: boolean
  readonly tableOfAuthorities: boolean
  readonly mailMerge: boolean
  readonly forms: boolean
  readonly digitalSignatures: boolean
  readonly encryption: boolean
  readonly permissions: boolean
  readonly templates: boolean
  readonly addins: boolean
  readonly vbaMacros: boolean
  readonly oleObjects: boolean
  readonly activeXControls: boolean
  readonly formFields: boolean
  readonly legacyShapes: boolean
  readonly mathAccents: boolean
  readonly mathBar: boolean
  readonly mathBorderBox: boolean
  readonly mathBox: boolean
  readonly mathD: boolean
  readonly mathEquationArray: boolean
  readonly mathFraction: boolean
  readonly mathFunction: boolean
  readonly mathGroupChr: boolean
  readonly mathLimit: boolean
  readonly mathMatrix: boolean
  readonly mathNary: boolean
  readonly mathPhantom: boolean
  readonly mathRadical: boolean
  readonly mathSubScript: boolean
  readonly mathSuperScript: boolean
}

// ============================================================
// Excel Features
// ============================================================

export interface ExcelFeatures {
  readonly worksheets: boolean
  readonly hiddenSheets: boolean
  readonly veryHiddenSheets: boolean
  readonly mergedCells: boolean
  readonly conditionalFormatting: boolean
  readonly charts: boolean
  readonly pivotTables: boolean
  readonly pivotCharts: boolean
  readonly tables: boolean
  readonly formulas: boolean
  readonly arrayFormulas: boolean
  readonly externalLinks: boolean
  readonly namedRanges: boolean
  readonly images: boolean
  readonly comments: boolean
  readonly threadedComments: boolean
  readonly cellNotes: boolean
  readonly freezePanes: boolean
  readonly printAreas: boolean
  readonly pageBreaks: boolean
  readonly macros: boolean
  readonly dataValidation: boolean
  readonly slicers: boolean
  readonly timelines: boolean
  readonly embeddedObjects: boolean
  readonly protection: boolean
  readonly cellStyles: boolean
  readonly numberFormats: boolean
  readonly dateFormats: boolean
  readonly currencyFormats: boolean
  readonly percentageFormats: boolean
  readonly customNumberFormats: boolean
  readonly autoFilter: boolean
  readonly sort: boolean
  readonly subtotals: boolean
  readonly grouping: boolean
  readonly outlines: boolean
  readonly sparklines: boolean
  readonly dataBars: boolean
  readonly colorScales: boolean
  readonly iconSets: boolean
  readonly top10: boolean
  readonly aboveAverage: boolean
  readonly unique: boolean
  readonly duplicate: boolean
  readonly containsText: boolean
  readonly cellSize: boolean
  readonly rowHeight: boolean
  readonly columnWidth: boolean
  readonly printTitles: boolean
  readonly printGridlines: boolean
  readonly printHeadings: boolean
  readonly headerFooter: boolean
  readonly pageSetup: boolean
  readonly customViews: boolean
  readonly scenarios: boolean
  readonly goalSeek: boolean
  readonly solver: boolean
  readonly whatIfAnalysis: boolean
  readonly dataTables: boolean
  readonly consolidation: boolean
  readonly linkSources: boolean
  readonly ods: boolean
  readonly csv: boolean
  readonly rtf: boolean
  readonly webQuery: boolean
  readonly databaseQuery: boolean
  readonly pivotCache: boolean
  readonly cubeFunctions: boolean
  readonly xLookup: boolean
  readonly xMatch: boolean
  readonly filterFunctions: boolean
  readonly dynamicArrays: boolean
  readonly lambda: boolean
  readonly let: boolean
  readonly reduce: boolean
  readonly map: boolean
  readonly chooseCols: boolean
  readonly vstack: boolean
  readonly hstack: boolean
  readonly toCol: boolean
  readonly filter: boolean
}

// ============================================================
// PowerPoint Features
// ============================================================

export interface PowerPointFeatures {
  readonly slides: boolean
  readonly layouts: boolean
  readonly masters: boolean
  readonly themes: boolean
  readonly images: boolean
  readonly tables: boolean
  readonly charts: boolean
  readonly smartArt: boolean
  readonly wordArt: boolean
  readonly text: boolean
  readonly animations: boolean
  readonly transitions: boolean
  readonly embeddedVideo: boolean
  readonly embeddedAudio: boolean
  readonly embeddedFonts: boolean
  readonly speakerNotes: boolean
  readonly comments: boolean
  readonly hyperlinks: boolean
  readonly threeDModels: boolean
  readonly morph: boolean
  readonly icons: boolean
  readonly svg: boolean
  readonly oleObjects: boolean
  readonly vba: boolean
  readonly embeddedFiles: boolean
  readonly slideBackgrounds: boolean
  readonly gradientFills: boolean
  readonly patternFills: boolean
  readonly pictureFills: boolean
  readonly shapeEffects: boolean
  readonly textEffects: boolean
  readonly shadowEffects: boolean
  readonly reflectionEffects: boolean
  readonly glowEffects: boolean
  readonly softEdgeEffects: boolean
  readonly bevelEffects: boolean
  readonly threeDEffects: boolean
  readonly connectorLines: boolean
  readonly freeformShapes: boolean
  readonly groupObjects: boolean
  readonly placeholders: boolean
  readonly slideSizes: boolean
  readonly customSlideSizes: boolean
  readonly handoutMasters: boolean
  readonly notesMasters: boolean
  readonly sections: boolean
  readonly slideNumbers: boolean
  readonly dateAndTime: boolean
  readonly headerFooter: boolean
  readonly oLEObjects: boolean
  readonly embeddedExcel: boolean
  readonly embeddedWord: boolean
  readonly embeddedVisio: boolean
  readonly embeddedProject: boolean
  readonly mediaControls: boolean
  readonly liveWeb: boolean
  readonly onlineVideo: boolean
  readonly qrCode: boolean
  readonly screenClipping: boolean
  readonly screenRecording: boolean
  readonly camRecorder: boolean
  readonly digitalInk: boolean
  readonly penInputs: boolean
  readonly touchInputs: boolean
  readonly inking: boolean
  readonly markup: boolean
  readonly annotations: boolean
  readonly reviewComments: boolean
  readonly coAuthoring: boolean
  readonly documentInspector: boolean
  readonly accessibilityChecker: boolean
  readonly spellCheck: boolean
  readonly grammarCheck: boolean
  readonly thesaurus: boolean
  readonly translate: boolean
  readonly dictation: boolean
  readonly designer: boolean
  readonly quickStyles: boolean
  readonly wordArtStyles: boolean
  readonly shapeStyles: boolean
  readonly themeVariants: boolean
  readonly colorVariants: boolean
  readonly fontVariants: boolean
  readonly effectVariants: boolean
}

// ============================================================
// Detected Feature
// ============================================================

export interface DetectedFeature {
  readonly name: string
  readonly classification: FeatureClassification
  readonly severity: Severity
  readonly description: string
  readonly count: number
  readonly details?: Record<string, unknown>
}

// ============================================================
// Complexity Metrics
// ============================================================

export interface ComplexityMetrics {
  readonly level: ComplexityLevel
  readonly score: number
  readonly documentSize: number
  readonly pageCount: number
  readonly slideCount: number
  readonly worksheetCount: number
  readonly objectCount: number
  readonly imageCount: number
  readonly chartCount: number
  readonly tableCount: number
  readonly shapeCount: number
  readonly animationCount: number
  readonly embeddedObjectCount: number
  readonly estimatedMemoryMB: number
  readonly estimatedRuntimeMs: number
  readonly featureCount: number
  readonly unsupportedFeatureCount: number
}

// ============================================================
// Quality Estimation
// ============================================================

export interface QualityEstimation {
  readonly expectedSimilarity: number
  readonly expectedRenderingQuality: "POOR" | "FAIR" | "GOOD" | "EXCELLENT"
  readonly expectedRuntime: number
  readonly expectedMemoryMB: number
  readonly expectedConversionSuccess: number
  readonly confidenceLevel: number
  readonly warnings: readonly string[]
}

// ============================================================
// Validation Error
// ============================================================

export interface ValidationError {
  readonly code: string
  readonly message: string
  readonly severity: "low" | "medium" | "high" | "critical"
  readonly file?: string
  readonly recoverable: boolean
}

// ============================================================
// Feature Report
// ============================================================

export interface OfficeFeatureReport {
  readonly documentType: OfficeDocumentType
  readonly officeVersion: string
  readonly complexity: ComplexityLevel
  readonly supportedFeatures: readonly string[]
  readonly partiallySupportedFeatures: readonly string[]
  readonly unsupportedFeatures: readonly string[]
  readonly unknownFeatures: readonly string[]
  readonly detectedFeatures: readonly DetectedFeature[]
  readonly complexityMetrics: ComplexityMetrics
  readonly qualityEstimation: QualityEstimation
  readonly recommendedEngine: EngineRecommendation
  readonly engineConfidence: number
  readonly validationErrors: readonly ValidationError[]
  readonly warnings: readonly string[]
  readonly analysisTime: number
}

// ============================================================
// Analyzer Options
// ============================================================

export interface AnalysisOptions {
  readonly includeValidation?: boolean
  readonly includeComplexity?: boolean
  readonly includeQualityEstimation?: boolean
  readonly maxFileSize?: number
  readonly timeout?: number
  readonly parallel?: boolean
}

// ============================================================
// Feature Detection Result
// ============================================================

export interface FeatureDetectionResult {
  readonly features: readonly DetectedFeature[]
  readonly supportedCount: number
  readonly partiallySupportedCount: number
  readonly unsupportedCount: number
  readonly unknownCount: number
}

// ============================================================
// Engine Capability
// ============================================================

export interface EngineCapability {
  readonly engine: EngineRecommendation
  readonly supportedFeatures: readonly string[]
  readonly partiallySupportedFeatures: readonly string[]
  readonly maxFileSize: number
  readonly maxComplexity: ComplexityLevel
  readonly estimatedQuality: number
}

// ============================================================
// Feature Event Data
// ============================================================

export interface FeatureEventData {
  readonly documentType: OfficeDocumentType
  readonly timestamp: Date
  readonly duration: number
  readonly featureCount: number
  readonly engineRecommendation?: EngineRecommendation
}
