// ============================================================
// Office Feature Analyzer
// Main coordinator for document analysis
// ============================================================

import type {
  OfficeDocumentType,
  OfficeFeatureReport,
  DetectedFeature,
  ComplexityMetrics,
  QualityEstimation,
  AnalysisOptions,
  ValidationError,
} from "./FeatureTypes"

import { FeatureClassifier } from "./FeatureClassifier"
import { ComplexityEstimator } from "./ComplexityEstimator"
import { EngineRecommendationService } from "./EngineRecommendationService"
import { FeatureValidation } from "./FeatureValidation"
import { FeatureEventEmitter } from "./FeatureEvents"
import { FeatureLogger } from "./FeatureLogger"
import { WordFeatureAnalyzer } from "./WordFeatureAnalyzer"
import { ExcelFeatureAnalyzer } from "./ExcelFeatureAnalyzer"
import { PowerPointFeatureAnalyzer } from "./PowerPointFeatureAnalyzer"

interface ZipEntry {
  readonly path: string
  readonly isDirectory: boolean
  readonly size: number
}

interface DocumentData {
  readonly files: readonly ZipEntry[]
  readonly rawFiles: Map<string, string | ArrayBuffer>
}

const DEFAULT_OPTIONS: AnalysisOptions = {
  includeValidation: true,
  includeComplexity: true,
  includeQualityEstimation: true,
  maxFileSize: 100 * 1024 * 1024,
  timeout: 30000,
  parallel: true,
}

export class OfficeFeatureAnalyzer {
  private readonly classifier: FeatureClassifier
  private readonly complexityEstimator: ComplexityEstimator
  private readonly engineService: EngineRecommendationService
  private readonly validation: FeatureValidation
  private readonly events: FeatureEventEmitter
  private readonly logger: FeatureLogger
  private readonly wordAnalyzer: WordFeatureAnalyzer
  private readonly excelAnalyzer: ExcelFeatureAnalyzer
  private readonly powerPointAnalyzer: PowerPointFeatureAnalyzer

  constructor() {
    this.classifier = new FeatureClassifier()
    this.complexityEstimator = new ComplexityEstimator()
    this.engineService = new EngineRecommendationService()
    this.validation = new FeatureValidation()
    this.events = new FeatureEventEmitter()
    this.logger = new FeatureLogger('OfficeFeatureAnalyzer')
    this.wordAnalyzer = new WordFeatureAnalyzer()
    this.excelAnalyzer = new ExcelFeatureAnalyzer()
    this.powerPointAnalyzer = new PowerPointFeatureAnalyzer()
  }

  /**
   * Get event emitter
   */
  get events_(): FeatureEventEmitter {
    return this.events
  }

  /**
   * Get logger
   */
  get logger_(): FeatureLogger {
    return this.logger
  }

  /**
   * Analyze an Office document
   */
  async analyzeOfficeDocument(
    documentType: OfficeDocumentType,
    documentData: DocumentData,
    options: AnalysisOptions = DEFAULT_OPTIONS
  ): Promise<OfficeFeatureReport> {
    const startTime = performance.now()
    const mergedOptions = { ...DEFAULT_OPTIONS, ...options }

    this.logger.info(`Starting analysis of ${documentType} document`, {
      documentType,
      fileCount: documentData.files.length,
      options: mergedOptions,
    })

    // Validate file size
    const totalSize = documentData.files.reduce((sum, f) => sum + f.size, 0)
    if (mergedOptions.maxFileSize && totalSize > mergedOptions.maxFileSize) {
      throw new Error(`Document size ${totalSize} exceeds maximum ${mergedOptions.maxFileSize}`)
    }

    let validationErrors: ValidationError[] = []

    // Step 1: Validate ZIP integrity
    if (mergedOptions.includeValidation) {
      this.logger.info("Validating ZIP integrity")
      const zipErrors = await this.validation.validateZipIntegrity(
        documentData.files,
        totalSize
      )
      validationErrors = [...validationErrors, ...zipErrors]
    }

    // Step 2: Validate document structure
    if (mergedOptions.includeValidation) {
      this.logger.info("Validating document structure")
      let structureResult
      switch (documentType) {
        case "docx":
          structureResult = await this.validation.validateWordDocument(documentData.files)
          break
        case "xlsx":
          structureResult = await this.validation.validateExcelDocument(documentData.files)
          break
        case "pptx":
          structureResult = await this.validation.validatePowerPointDocument(documentData.files)
          break
        default:
          structureResult = { isValid: true, errors: [], warnings: [], fileCount: 0, mediaCount: 0, hasRelationships: false, hasContentTypes: false, hasMainDocument: false }
      }
      validationErrors = [...validationErrors, ...structureResult.errors]
    }

    // Step 3: Detect features
    this.logger.info("Detecting features")
    const detectionResult = await this.detectFeatures(documentType, documentData)

    // Step 4: Classify features
    this.logger.info("Classifying features")
    const classifiedFeatures = this.classifier.classifyFeatures(
      detectionResult.features.map((f) => f.name),
      documentType as "docx" | "xlsx" | "pptx"
    )

    // Step 5: Calculate complexity
    let complexityMetrics: ComplexityMetrics
    if (mergedOptions.includeComplexity) {
      this.logger.info("Calculating complexity")
      complexityMetrics = this.complexityEstimator.estimateComplexity({
        documentSize: totalSize,
        pageCount: 0,
        slideCount: 0,
        worksheetCount: 0,
        objectCount: detectionResult.features.filter((f) => f.count > 0).length,
        imageCount: detectionResult.features.find((f) => f.name === "Images")?.count || 0,
        chartCount: detectionResult.features.find((f) => f.name === "Charts")?.count || 0,
        tableCount: detectionResult.features.find((f) => f.name === "Tables")?.count || 0,
        shapeCount: detectionResult.features.find((f) => f.name === "Shapes")?.count || 0,
        animationCount: detectionResult.features.find((f) => f.name === "Animations")?.count || 0,
        embeddedObjectCount: detectionResult.features.find((f) => f.name === "OLEObjects")?.count || 0,
        features: classifiedFeatures.features,
        documentType,
      })
    } else {
      complexityMetrics = {
        level: "LOW",
        score: 0,
        documentSize: totalSize,
        pageCount: 0,
        slideCount: 0,
        worksheetCount: 0,
        objectCount: 0,
        imageCount: 0,
        chartCount: 0,
        tableCount: 0,
        shapeCount: 0,
        animationCount: 0,
        embeddedObjectCount: 0,
        estimatedMemoryMB: 0,
        estimatedRuntimeMs: 0,
        featureCount: 0,
        unsupportedFeatureCount: 0,
      }
    }

    // Step 6: Recommend engine
    this.logger.info("Recommending engine")
    const engineRecommendation = this.engineService.recommendEngine(
      documentType,
      complexityMetrics.level,
      totalSize,
      classifiedFeatures.features
    )

    // Step 7: Estimate quality
    let qualityEstimation: QualityEstimation
    if (mergedOptions.includeQualityEstimation) {
      this.logger.info("Estimating quality")
      qualityEstimation = this.engineService.estimateQuality(
        engineRecommendation.engine,
        classifiedFeatures.features,
        complexityMetrics.level
      )
    } else {
      qualityEstimation = {
        expectedSimilarity: 80,
        expectedRenderingQuality: "GOOD",
        expectedRuntime: 5000,
        expectedMemoryMB: 100,
        expectedConversionSuccess: 90,
        confidenceLevel: 80,
        warnings: [],
      }
    }

    // Step 8: Build report
    const analysisTime = performance.now() - startTime

    const report = {
      documentType,
      officeVersion: this.detectOfficeVersion(documentData),
      complexity: complexityMetrics.level,
      supportedFeatures: classifiedFeatures.features
        .filter((f) => f.classification === "SUPPORTED")
        .map((f) => f.name),
      partiallySupportedFeatures: classifiedFeatures.features
        .filter((f) => f.classification === "PARTIALLY_SUPPORTED")
        .map((f) => f.name),
      unsupportedFeatures: classifiedFeatures.features
        .filter((f) => f.classification === "UNSUPPORTED")
        .map((f) => f.name),
      unknownFeatures: classifiedFeatures.features
        .filter((f) => f.classification === "UNKNOWN")
        .map((f) => f.name),
      detectedFeatures: classifiedFeatures.features,
      complexityMetrics,
      qualityEstimation,
      recommendedEngine: engineRecommendation.engine,
      engineConfidence: engineRecommendation.confidence,
      validationErrors,
      warnings: qualityEstimation.warnings,
      analysisTime,
    } as OfficeFeatureReport;

    // Emit events
    (this.events as unknown as { emitDocumentAnalyzed: (event: Record<string, unknown>) => void }).emitDocumentAnalyzed({
      documentType,
      timestamp: new Date(),
      duration: analysisTime,
      featureCount: classifiedFeatures.features.length,
      engineRecommendation: engineRecommendation.engine,
    })

    this.logger.info("Analysis complete", {
      documentType,
      complexity: complexityMetrics.level,
      engine: engineRecommendation.engine,
      duration: analysisTime,
    })

    return report
  }

  /**
   * Detect features based on document type
   */
  private async detectFeatures(
    documentType: OfficeDocumentType,
    documentData: DocumentData
  ): Promise<{ features: readonly DetectedFeature[] }> {
    switch (documentType) {
      case "docx":
        return this.analyzeWord(documentData)
      case "xlsx":
        return this.analyzeExcel(documentData)
      case "pptx":
        return this.analyzePowerPoint(documentData)
      default:
        return { features: [] }
    }
  }

  /**
   * Analyze Word document
   */
  private async analyzeWord(documentData: DocumentData): Promise<{ features: readonly DetectedFeature[] }> {
    const documentXml = documentData.rawFiles.get("word/document.xml") as string
    const stylesXml = documentData.rawFiles.get("word/styles.xml") as string | undefined
    const settingsXml = documentData.rawFiles.get("word/settings.xml") as string | undefined
    const numberingXml = documentData.rawFiles.get("word/numbering.xml") as string | undefined
    const commentsXml = documentData.rawFiles.get("word/comments.xml") as string | undefined
    const footnotesXml = documentData.rawFiles.get("word/footnotes.xml") as string | undefined
    const endnotesXml = documentData.rawFiles.get("word/endnotes.xml") as string | undefined
    const themeXml = documentData.rawFiles.get("word/theme/theme1.xml") as string | undefined
    const relsXml = documentData.rawFiles.get("word/_rels/document.xml.rels") as string
    const contentTypesXml = documentData.rawFiles.get("[Content_Types].xml") as string

    const mediaFiles = documentData.files
      .filter((f) => f.path.startsWith("word/media/"))
      .map((f) => f.path)

    if (!documentXml) {
      throw new Error("Missing word/document.xml")
    }

    const result = await this.wordAnalyzer.analyzeDocument({
      documentXml,
      stylesXml,
      settingsXml,
      numberingXml,
      commentsXml,
      footnotesXml,
      endnotesXml,
      themeXml,
      mediaFiles,
      relsXml,
      contentTypesXml,
    })

    return { features: result.features }
  }

  /**
   * Analyze Excel document
   */
  private async analyzeExcel(documentData: DocumentData): Promise<{ features: readonly DetectedFeature[] }> {
    const workbookXml = documentData.rawFiles.get("xl/workbook.xml") as string
    const stylesXml = documentData.rawFiles.get("xl/styles.xml") as string | undefined
    const sharedStringsXml = documentData.rawFiles.get("xl/sharedStrings.xml") as string | undefined
    const relsXml = documentData.rawFiles.get("xl/_rels/workbook.xml.rels") as string
    const contentTypesXml = documentData.rawFiles.get("[Content_Types].xml") as string

    // Get worksheet files
    const worksheetFiles = documentData.files
      .filter((f) => f.path.match(/^xl\/worksheets\/sheet\d+\.xml$/))
      .sort((a, b) => a.path.localeCompare(b.path, undefined, { numeric: true }))

    const worksheets: { name: string; xml: string }[] = []
    for (const wsFile of worksheetFiles) {
      const xml = documentData.rawFiles.get(wsFile.path) as string
      if (xml) {
        worksheets.push({ name: wsFile.path, xml })
      }
    }

    const mediaFiles = documentData.files
      .filter((f) => f.path.startsWith("xl/media/"))
      .map((f) => f.path)

    if (!workbookXml) {
      throw new Error("Missing xl/workbook.xml")
    }

    const result = await this.excelAnalyzer.analyzeDocument({
      workbookXml,
      stylesXml,
      sharedStringsXml,
      worksheets,
      relsXml,
      contentTypesXml,
      mediaFiles,
    })

    return { features: result.features }
  }

  /**
   * Analyze PowerPoint document
   */
  private async analyzePowerPoint(documentData: DocumentData): Promise<{ features: readonly DetectedFeature[] }> {
    const presentationXml = documentData.rawFiles.get("ppt/presentation.xml") as string
    const slideMastersXml = documentData.rawFiles.get("ppt/slideMasters/slideMaster1.xml") as string | undefined
    const slideLayoutsXml = documentData.rawFiles.get("ppt/slideLayouts/slideLayout1.xml") as string | undefined
    const notesMasterXml = documentData.rawFiles.get("ppt/notesMasters/notesMaster1.xml") as string | undefined
    const themeXml = documentData.rawFiles.get("ppt/theme/theme1.xml") as string | undefined
    const relsXml = documentData.rawFiles.get("ppt/_rels/presentation.xml.rels") as string
    const contentTypesXml = documentData.rawFiles.get("[Content_Types].xml") as string

    // Get slide files
    const slideFiles = documentData.files
      .filter((f) => f.path.match(/^ppt\/slides\/slide\d+\.xml$/))
      .sort((a, b) => a.path.localeCompare(b.path, undefined, { numeric: true }))

    const slides: { name: string; xml: string }[] = []
    for (const slideFile of slideFiles) {
      const xml = documentData.rawFiles.get(slideFile.path) as string
      if (xml) {
        slides.push({ name: slideFile.path, xml })
      }
    }

    const mediaFiles = documentData.files
      .filter((f) => f.path.startsWith("ppt/media/"))
      .map((f) => f.path)

    if (!presentationXml) {
      throw new Error("Missing ppt/presentation.xml")
    }

    const result = await this.powerPointAnalyzer.analyzeDocument({
      presentationXml,
      slideMastersXml,
      slideLayoutsXml,
      notesMasterXml,
      themeXml,
      slides,
      relsXml,
      contentTypesXml,
      mediaFiles,
    })

    return { features: result.features }
  }

  /**
   * Detect Office version from document metadata
   */
  private detectOfficeVersion(documentData: DocumentData): string {
    const docProps = documentData.rawFiles.get("docProps/app.xml") as string | undefined
    if (docProps) {
      const versionMatch = docProps.match(/<Application>(.*?)<\/Application>/)
      if (versionMatch) {
        return versionMatch[1]
      }
    }
    return "Unknown"
  }
}
