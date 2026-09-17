// ============================================================
// Engine Recommendation Service
// Recommends optimal conversion engine based on analysis
// ============================================================

import type {
  EngineRecommendation,
  ComplexityLevel,
  DetectedFeature,
  OfficeDocumentType,
  QualityEstimation,
} from "./FeatureTypes"

interface EngineProfile {
  readonly engine: EngineRecommendation
  readonly maxComplexity: ComplexityLevel
  readonly maxFileSize: number
  readonly supportedFormats: readonly OfficeDocumentType[]
  readonly featureSupport: readonly string[]
  readonly partialFeatureSupport: readonly string[]
  readonly estimatedQuality: number
  readonly estimatedSpeed: number
  readonly reliability: number
}

const ENGINE_PROFILES: readonly EngineProfile[] = [
  {
    engine: "Browser",
    maxComplexity: "LOW",
    maxFileSize: 10 * 1024 * 1024,
    supportedFormats: ["docx", "xlsx", "pptx"],
    featureSupport: [
      "Paragraphs", "Tables", "Images", "Hyperlinks", "PageBreaks",
      "Headers", "Footers", "NumberedLists", "BulletedLists",
      "TextAlignment", "ParagraphSpacing", "LineSpacing", "Indentation",
      "Worksheets", "MergedCells", "CellStyles", "NumberFormats",
      "Slides", "Text", "Themes", "Comments",
    ],
    partialFeatureSupport: [
      "FloatingImages", "TextBoxes", "Shapes", "DrawingMlObjects",
      "ConditionalFormatting", "Formulas", "DataValidation",
      "Tables", "SlideBackgrounds", "GradientFills",
    ],
    estimatedQuality: 75,
    estimatedSpeed: 95,
    reliability: 90,
  },
  {
    engine: "LibreOffice",
    maxComplexity: "HIGH",
    maxFileSize: 100 * 1024 * 1024,
    supportedFormats: ["docx", "xlsx", "pptx", "odt", "ods", "odp"],
    featureSupport: [
      "Paragraphs", "Sections", "PageBreaks", "Columns", "Headers", "Footers",
      "Footnotes", "Endnotes", "Bookmarks", "Hyperlinks", "Tables", "MergedCells",
      "Images", "FloatingImages", "TextBoxes", "Shapes", "DrawingMlObjects",
      "Comments", "TrackChanges", "ContentControls", "CustomStyles", "Themes",
      "NumberedLists", "BulletedLists", "TextAlignment", "ParagraphSpacing",
      "LineSpacing", "Indentation", "Borders", "Shading", "CellPadding",
      "Worksheets", "HiddenSheets", "MergedCells", "ConditionalFormatting",
      "Formulas", "NamedRanges", "Images", "Comments", "FreezePanes",
      "PrintAreas", "PageBreaks", "DataValidation", "CellStyles",
      "NumberFormats", "AutoFilter", "Sort", "Subtotals",
      "Slides", "Layouts", "Masters", "Themes", "Images", "Tables",
      "Text", "SpeakerNotes", "Comments", "Hyperlinks",
      "SlideBackgrounds", "GradientFills", "PatternFills", "PictureFills",
      "ShapeEffects", "TextEffects", "ConnectorLines", "FreeformShapes",
      "GroupObjects", "Placeholders", "SlideSizes", "Sections",
    ],
    partialFeatureSupport: [
      "NestedTables", "SmartArt", "Charts", "Equations", "MathML",
      "EmbeddedFonts", "Watermarks", "BackgroundImages", "RTLLanguages",
      "ConditionalFormatting", "ArrayFormulas", "ExternalLinks",
      "PivotTables", "Sparklines", "Slicers", "Timelines",
      "Charts", "SmartArt", "WordArt", "Icons", "SVG",
      "ThreeDEffects", "EmbeddedFonts",
    ],
    estimatedQuality: 92,
    estimatedSpeed: 60,
    reliability: 85,
  },
  {
    engine: "MicrosoftOffice",
    maxComplexity: "CRITICAL",
    maxFileSize: 500 * 1024 * 1024,
    supportedFormats: ["docx", "xlsx", "pptx"],
    featureSupport: [
      "Paragraphs", "Sections", "PageBreaks", "Columns", "Headers", "Footers",
      "Footnotes", "Endnotes", "Bookmarks", "Hyperlinks", "Tables", "MergedCells",
      "NestedTables", "Images", "FloatingImages", "TextBoxes", "Shapes",
      "DrawingMlObjects", "SmartArt", "Charts", "Equations", "Comments",
      "TrackChanges", "ContentControls", "CustomStyles", "EmbeddedFonts",
      "Themes", "Watermarks", "BackgroundImages", "RTLLanguages", "Unicode",
      "Macros", "DocumentProtection", "MathML", "Glossary", "Bibliography",
      "TableOfContents", "Index", "NumberedLists", "BulletedLists",
      "TextAlignment", "ParagraphSpacing", "LineSpacing", "Indentation",
      "Borders", "Shading", "CellPadding", "CellVerticalAlignment",
      "TextWrapping", "RepeatTableHeaders", "TableOfAuthorities", "MailMerge",
      "Forms", "DigitalSignatures", "Encryption", "Permissions", "Templates",
      "Addins", "VBAMacros", "OLEObjects", "ActiveXControls", "FormFields",
      "LegacyShapes",
      "Worksheets", "HiddenSheets", "VeryHiddenSheets", "MergedCells",
      "ConditionalFormatting", "Charts", "PivotTables", "PivotCharts",
      "Tables", "Formulas", "ArrayFormulas", "ExternalLinks", "NamedRanges",
      "Images", "Comments", "ThreadedComments", "CellNotes", "FreezePanes",
      "PrintAreas", "PageBreaks", "Macros", "DataValidation", "Slicers",
      "Timelines", "EmbeddedObjects", "Protection", "CellStyles",
      "NumberFormats", "DateFormats", "CurrencyFormats", "PercentageFormats",
      "CustomNumberFormats", "AutoFilter", "Sort", "Subtotals", "Grouping",
      "Outlines", "DataBars", "ColorScales", "IconSets", "Top10",
      "AboveAverage", "Unique", "Duplicate", "ContainsText", "CellSize",
      "RowHeight", "ColumnWidth", "PrintTitles", "PrintGridlines",
      "PrintHeadings", "HeaderFooter", "PageSetup", "CustomViews", "Scenarios",
      "GoalSeek", "Solver", "WhatIfAnalysis", "DataTables", "Consolidation",
      "LinkSources", "ODS", "CSV", "RTF", "WebQuery", "DatabaseQuery",
      "PivotCache", "CubeFunctions", "XLookup", "XMatch", "FilterFunctions",
      "DynamicArrays", "Let", "Reduce", "Map", "ChooseCols", "Vstack",
      "Hstack", "ToCol",
      "Slides", "Layouts", "Masters", "Themes", "Images", "Tables",
      "Charts", "SmartArt", "WordArt", "Text", "Animations", "Transitions",
      "EmbeddedVideo", "EmbeddedAudio", "EmbeddedFonts", "SpeakerNotes",
      "Comments", "Hyperlinks", "ThreeDModels", "Icons", "SVG",
      "OLEObjects", "VBA", "EmbeddedFiles", "SlideBackgrounds",
      "GradientFills", "PatternFills", "PictureFills", "ShapeEffects",
      "TextEffects", "ShadowEffects", "ReflectionEffects", "GlowEffects",
      "SoftEdgeEffects", "BevelEffects", "ThreeDEffects", "ConnectorLines",
      "FreeformShapes", "GroupObjects", "Placeholders", "SlideSizes",
      "CustomSlideSizes", "HandoutMasters", "NotesMasters", "Sections",
      "SlideNumbers", "DateAndTime", "HeaderFooter",
    ],
    partialFeatureSupport: [],
    estimatedQuality: 99,
    estimatedSpeed: 30,
    reliability: 95,
  },
  {
    engine: "OnlyOffice",
    maxComplexity: "HIGH",
    maxFileSize: 200 * 1024 * 1024,
    supportedFormats: ["docx", "xlsx", "pptx", "odt", "ods", "odp"],
    featureSupport: [
      "Paragraphs", "Sections", "PageBreaks", "Columns", "Headers", "Footers",
      "Footnotes", "Endnotes", "Bookmarks", "Hyperlinks", "Tables", "MergedCells",
      "Images", "FloatingImages", "TextBoxes", "Shapes", "DrawingMlObjects",
      "Comments", "TrackChanges", "ContentControls", "CustomStyles", "Themes",
      "NumberedLists", "BulletedLists", "TextAlignment", "ParagraphSpacing",
      "LineSpacing", "Indentation", "Borders", "Shading",
      "Worksheets", "HiddenSheets", "MergedCells", "ConditionalFormatting",
      "Formulas", "NamedRanges", "Images", "Comments", "FreezePanes",
      "PrintAreas", "PageBreaks", "DataValidation", "CellStyles",
      "NumberFormats", "AutoFilter", "Sort",
      "Slides", "Layouts", "Masters", "Themes", "Images", "Tables",
      "Text", "SpeakerNotes", "Comments", "Hyperlinks",
      "SlideBackgrounds", "GradientFills", "ShapeEffects", "TextEffects",
      "ConnectorLines", "FreeformShapes", "GroupObjects", "Placeholders",
      "SlideSizes", "Sections",
    ],
    partialFeatureSupport: [
      "NestedTables", "SmartArt", "Charts", "Equations",
      "EmbeddedFonts", "ConditionalFormatting", "ArrayFormulas",
      "PivotTables", "Charts", "SmartArt", "WordArt",
    ],
    estimatedQuality: 88,
    estimatedSpeed: 50,
    reliability: 80,
  },
  {
    engine: "CloudAPI",
    maxComplexity: "CRITICAL",
    maxFileSize: 1000 * 1024 * 1024,
    supportedFormats: ["docx", "xlsx", "pptx", "odt", "ods", "odp"],
    featureSupport: ["*"],
    partialFeatureSupport: [],
    estimatedQuality: 95,
    estimatedSpeed: 40,
    reliability: 85,
  },
  {
    engine: "AI",
    maxComplexity: "CRITICAL",
    maxFileSize: 500 * 1024 * 1024,
    supportedFormats: ["docx", "xlsx", "pptx", "odt", "ods", "odp"],
    featureSupport: ["*"],
    partialFeatureSupport: [],
    estimatedQuality: 85,
    estimatedSpeed: 20,
    reliability: 70,
  },
]

export class EngineRecommendationService {
  private readonly profiles: readonly EngineProfile[] = ENGINE_PROFILES

  /**
   * Recommend engine based on document analysis
   */
  recommendEngine(
    documentType: OfficeDocumentType,
    complexityLevel: ComplexityLevel,
    fileSize: number,
    features: readonly DetectedFeature[],
    requiredFeatures: readonly string[] = []
  ): { engine: EngineRecommendation; confidence: number; reason: string } {
    const unsupportedFeatures = features.filter((f) => f.classification === "UNSUPPORTED")
    const hasUnsupported = unsupportedFeatures.length > 0

    // Score each engine
    const scores: Array<{ engine: EngineRecommendation; score: number; reason: string }> = []

    for (const profile of this.profiles) {
      const result = this.scoreEngine(profile, {
        documentType,
        complexityLevel,
        fileSize,
        features,
        hasUnsupported,
        unsupportedFeatures,
        requiredFeatures,
      })

      scores.push(result)
    }

    // Sort by score descending
    scores.sort((a, b) => b.score - a.score)

    const best = scores[0]
    return {
      engine: best.engine,
      confidence: Math.round(best.score),
      reason: best.reason,
    }
  }

  /**
   * Score an engine for the given document
   */
  private scoreEngine(
    profile: EngineProfile,
    params: {
      documentType: OfficeDocumentType
      complexityLevel: ComplexityLevel
      fileSize: number
      features: readonly DetectedFeature[]
      hasUnsupported: boolean
      unsupportedFeatures: readonly DetectedFeature[]
      requiredFeatures: readonly string[]
    }
  ): { engine: EngineRecommendation; score: number; reason: string } {
    let score = 0
    const reasons: string[] = []

    // Format support
    if (profile.supportedFormats.includes(params.documentType)) {
      score += 20
      reasons.push("Supports document format")
    } else {
      return { engine: profile.engine, score: 0, reason: "Does not support document format" }
    }

    // File size
    if (params.fileSize <= profile.maxFileSize) {
      score += 15
    } else {
      score -= 30
      reasons.push("File size exceeds engine limit")
    }

    // Complexity
    const complexityOrder: ComplexityLevel[] = ["LOW", "MEDIUM", "HIGH", "CRITICAL"]
    const profileMaxIdx = complexityOrder.indexOf(profile.maxComplexity)
    const docComplexityIdx = complexityOrder.indexOf(params.complexityLevel)

    if (docComplexityIdx <= profileMaxIdx) {
      score += 20
      reasons.push("Complexity within engine capability")
    } else {
      score -= 20
      reasons.push("Complexity exceeds engine capability")
    }

    // Feature support
    let supportedCount = 0
    for (const feature of params.features) {
      if (profile.featureSupport.includes("*") || profile.featureSupport.includes(feature.name)) {
        supportedCount++
      } else if (profile.partialFeatureSupport.includes(feature.name)) {
        supportedCount += 0.5
      }
    }

    const featureScore = params.features.length > 0
      ? (supportedCount / params.features.length) * 30
      : 15

    score += featureScore
    reasons.push(`${Math.round(supportedCount)}/${params.features.length} features supported`)

    // Unsupported features impact
    if (params.hasUnsupported) {
      const criticalUnsupported = params.unsupportedFeatures.filter(
        (f) => f.severity === "CRITICAL" || f.severity === "HIGH"
      )

      if (criticalUnsupported.length > 0 && profile.engine === "Browser") {
        score -= 40
        reasons.push("Critical features not supported in browser engine")
      } else if (criticalUnsupported.length > 0) {
        score -= 10
        reasons.push(`${criticalUnsupported.length} critical features not natively supported`)
      }
    }

    // Quality and speed bonuses
    score += profile.estimatedQuality * 0.1
    score += profile.estimatedSpeed * 0.05
    score += profile.reliability * 0.1

    // Engine-specific bonuses
    if (profile.engine === "MicrosoftOffice" && params.hasUnsupported) {
      score += 10
      reasons.push("Best compatibility for complex features")
    }

    if (profile.engine === "Browser" && !params.hasUnsupported && params.complexityLevel === "LOW") {
      score += 15
      reasons.push("Fast client-side conversion for simple documents")
    }

    return {
      engine: profile.engine,
      score: Math.max(0, Math.min(100, score)),
      reason: reasons.join("; ") || "Default selection",
    }
  }

  /**
   * Estimate conversion quality
   */
  estimateQuality(
    engine: EngineRecommendation,
    features: readonly DetectedFeature[],
    complexityLevel: ComplexityLevel
  ): QualityEstimation {
    const profile = this.profiles.find((p) => p.engine === engine)
    if (!profile) {
      return {
        expectedSimilarity: 50,
        expectedRenderingQuality: "FAIR",
        expectedRuntime: 5000,
        expectedMemoryMB: 100,
        expectedConversionSuccess: 80,
        confidenceLevel: 50,
        warnings: ["Unknown engine"],
      }
    }

    const unsupportedCount = features.filter((f) => f.classification === "UNSUPPORTED").length
    const partialCount = features.filter((f) => f.classification === "PARTIALLY_SUPPORTED").length

    const similarityBase = profile.estimatedQuality
    const unsupportedPenalty = unsupportedCount * 5
    const partialPenalty = partialCount * 2
    const complexityPenalty = complexityLevel === "CRITICAL" ? 15 : complexityLevel === "HIGH" ? 8 : complexityLevel === "MEDIUM" ? 3 : 0

    const expectedSimilarity = Math.max(30, Math.min(99, similarityBase - unsupportedPenalty - partialPenalty - complexityPenalty))

    let expectedRenderingQuality: QualityEstimation["expectedRenderingQuality"]
    if (expectedSimilarity >= 95) expectedRenderingQuality = "EXCELLENT"
    else if (expectedSimilarity >= 85) expectedRenderingQuality = "GOOD"
    else if (expectedSimilarity >= 70) expectedRenderingQuality = "FAIR"
    else expectedRenderingQuality = "POOR"

    const warnings: string[] = []
    if (unsupportedCount > 0) {
      warnings.push(`${unsupportedCount} features not supported by ${engine}`)
    }
    if (complexityLevel === "CRITICAL") {
      warnings.push("Document complexity is critical")
    }

    return {
      expectedSimilarity,
      expectedRenderingQuality,
      expectedRuntime: profile.estimatedSpeed > 70 ? 2000 : profile.estimatedSpeed > 40 ? 5000 : 10000,
      expectedMemoryMB: profile.estimatedQuality > 90 ? 200 : 100,
      expectedConversionSuccess: profile.reliability,
      confidenceLevel: profile.reliability,
      warnings,
    }
  }

  /**
   * Get engine capabilities
   */
  getEngineCapabilities(engine: EngineRecommendation): EngineProfile | undefined {
    return this.profiles.find((p) => p.engine === engine)
  }

  /**
   * Get all available engines
   */
  getAvailableEngines(): readonly EngineRecommendation[] {
    return this.profiles.map((p) => p.engine)
  }
}
