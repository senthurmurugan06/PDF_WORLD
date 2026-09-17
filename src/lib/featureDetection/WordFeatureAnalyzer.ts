// ============================================================
// Word Feature Analyzer
// Parses Word document XML to detect features
// ============================================================

import type {
  DetectedFeature,
  FeatureDetectionResult,
} from "./FeatureTypes"

interface WordDocumentData {
  readonly documentXml: string
  readonly stylesXml?: string
  readonly settingsXml?: string
  readonly numberingXml?: string
  readonly commentsXml?: string
  readonly footnotesXml?: string
  readonly endnotesXml?: string
  readonly themeXml?: string
  readonly mediaFiles: readonly string[]
  readonly relsXml: string
  readonly contentTypesXml: string
}

const ALL_WORD_FEATURES: readonly string[] = [
  "Paragraphs", "Sections", "PageBreaks", "Columns", "Headers", "Footers",
  "Footnotes", "Endnotes", "Bookmarks", "Hyperlinks", "Tables", "MergedCells",
  "NestedTables", "Images", "FloatingImages", "TextBoxes", "Shapes",
  "DrawingMlObjects", "SmartArt", "Charts", "Equations", "Comments",
  "TrackChanges", "ContentControls", "CustomStyles", "EmbeddedFonts", "Themes",
  "Watermarks", "BackgroundImages", "RTLLanguages", "Unicode", "Macros",
  "DocumentProtection", "MathML", "Glossary", "Bibliography", "TableOfContents",
  "Index", "NumberedLists", "BulletedLists", "TextAlignment", "ParagraphSpacing",
  "LineSpacing", "Indentation", "Borders", "Shading", "CellPadding",
  "CellVerticalAlignment", "TextWrapping", "RepeatTableHeaders",
  "TableOfAuthorities", "MailMerge", "Forms", "DigitalSignatures",
  "Encryption", "Permissions", "Templates", "Addins", "VBAMacros",
  "OLEObjects", "ActiveXControls", "FormFields", "LegacyShapes",
]

export class WordFeatureAnalyzer {
  /**
   * Analyze a Word document
   */
  async analyzeDocument(
    documentData: WordDocumentData
  ): Promise<FeatureDetectionResult> {
    const features = new Map<string, DetectedFeature>()
    const doc = this.parseXml(documentData.documentXml)

    // Detect all features
    this.detectParagraphs(doc, features)
    this.detectSections(doc, features)
    this.detectPageBreaks(doc, features)
    this.detectColumns(doc, features)
    this.detectHeadersAndFooters(doc, features)
    this.detectFootnotes(doc, features)
    this.detectEndnotes(doc, features)
    this.detectBookmarks(doc, features)
    this.detectHyperlinks(doc, features)
    this.detectTables(doc, features)
    this.detectImages(doc, features)
    this.detectTextBoxes(doc, features)
    this.detectShapes(doc, features)
    this.detectDrawingMl(doc, features)
    this.detectComments(doc, documentData, features)
    this.detectTrackChanges(doc, features)
    this.detectContentControls(doc, features)
    this.detectStyles(documentData, features)
    this.detectNumbering(documentData, features)
    this.detectThemes(documentData, features)
    this.detectEquations(doc, features)
    this.detectSmartArt(doc, features)
    this.detectCharts(doc, features)
    this.detectMath(doc, features)
    this.detectLists(doc, features)
    this.detectFormatting(doc, features)
    this.detectDocumentProtection(doc, features)

    return this.buildResult(features)
  }

  /**
   * Parse XML (simple DOMParser-based)
   */
  private parseXml(xml: string): Document {
    if (typeof DOMParser !== "undefined") {
      return new DOMParser().parseFromString(xml, "application/xml")
    }
    // Fallback for non-browser environments
    return { documentElement: null } as unknown as Document
  }

  /**
   * Detect paragraphs
   */
  private detectParagraphs(doc: Document, features: Map<string, DetectedFeature>): void {
    const paragraphs = doc.querySelectorAll("w\\:p, p")
    features.set("Paragraphs", {
      name: "Paragraphs",
      classification: "SUPPORTED",
      severity: "INFO",
      description: "Document contains paragraph elements",
      count: paragraphs.length,
    })
  }

  /**
   * Detect sections
   */
  private detectSections(doc: Document, features: Map<string, DetectedFeature>): void {
    const sections = doc.querySelectorAll("w\\:sectPr, sectPr")
    features.set("Sections", {
      name: "Sections",
      classification: "SUPPORTED",
      severity: "INFO",
      description: "Document contains section definitions",
      count: sections.length,
    })
  }

  /**
   * Detect page breaks
   */
  private detectPageBreaks(doc: Document, features: Map<string, DetectedFeature>): void {
    const breaks = doc.querySelectorAll("w\\:br[type=\"page\"], br[type=\"page\"]")
    const pageBreakBefore = doc.querySelectorAll("w\\:pageBreakBefore, pageBreakBefore")
    const count = breaks.length + pageBreakBefore.length
    features.set("PageBreaks", {
      name: "PageBreaks",
      classification: "SUPPORTED",
      severity: "INFO",
      description: "Document contains page breaks",
      count,
    })
  }

  /**
   * Detect columns
   */
  private detectColumns(doc: Document, features: Map<string, DetectedFeature>): void {
    const columns = doc.querySelectorAll("w\\:cols, cols")
    features.set("Columns", {
      name: "Columns",
      classification: "SUPPORTED",
      severity: "INFO",
      description: "Document contains column layouts",
      count: columns.length,
    })
  }

  /**
   * Detect headers and footers
   */
  private detectHeadersAndFooters(doc: Document, features: Map<string, DetectedFeature>): void {
    const headers = doc.querySelectorAll("w\\:headerReference, headerReference")
    const footers = doc.querySelectorAll("w\\:footerReference, footerReference")
    features.set("Headers", {
      name: "Headers",
      classification: "SUPPORTED",
      severity: "INFO",
      description: "Document contains headers",
      count: headers.length,
    })
    features.set("Footers", {
      name: "Footers",
      classification: "SUPPORTED",
      severity: "INFO",
      description: "Document contains footers",
      count: footers.length,
    })
  }

  /**
   * Detect footnotes
   */
  private detectFootnotes(doc: Document, features: Map<string, DetectedFeature>): void {
    const footnotes = doc.querySelectorAll("w\\:footnoteReference, footnoteReference")
    features.set("Footnotes", {
      name: "Footnotes",
      classification: "SUPPORTED",
      severity: "INFO",
      description: "Document contains footnotes",
      count: footnotes.length,
    })
  }

  /**
   * Detect endnotes
   */
  private detectEndnotes(doc: Document, features: Map<string, DetectedFeature>): void {
    const endnotes = doc.querySelectorAll("w\\:endnoteReference, endnoteReference")
    features.set("Endnotes", {
      name: "Endnotes",
      classification: "SUPPORTED",
      severity: "INFO",
      description: "Document contains endnotes",
      count: endnotes.length,
    })
  }

  /**
   * Detect bookmarks
   */
  private detectBookmarks(doc: Document, features: Map<string, DetectedFeature>): void {
    const bookmarks = doc.querySelectorAll("w\\:bookmarkStart, bookmarkStart")
    features.set("Bookmarks", {
      name: "Bookmarks",
      classification: "SUPPORTED",
      severity: "INFO",
      description: "Document contains bookmarks",
      count: bookmarks.length,
    })
  }

  /**
   * Detect hyperlinks
   */
  private detectHyperlinks(doc: Document, features: Map<string, DetectedFeature>): void {
    const hyperlinks = doc.querySelectorAll("w\\:hyperlink, hyperlink")
    features.set("Hyperlinks", {
      name: "Hyperlinks",
      classification: "SUPPORTED",
      severity: "INFO",
      description: "Document contains hyperlinks",
      count: hyperlinks.length,
    })
  }

  /**
   * Detect tables
   */
  private detectTables(doc: Document, features: Map<string, DetectedFeature>): void {
    const tables = doc.querySelectorAll("w\\:tbl, tbl")
    features.set("Tables", {
      name: "Tables",
      classification: "SUPPORTED",
      severity: "INFO",
      description: "Document contains tables",
      count: tables.length,
    })

    // Detect merged cells
    let mergedCount = 0
    for (const table of tables) {
      const cells = table.querySelectorAll("w\\:tc, tc")
      for (const cell of cells) {
        if (cell.querySelector("w\\:vMerge, vMerge")) mergedCount++
      }
    }
    if (mergedCount > 0) {
      features.set("MergedCells", {
        name: "MergedCells",
        classification: "SUPPORTED",
        severity: "INFO",
        description: "Tables contain merged cells",
        count: mergedCount,
      })
    }

    // Detect nested tables
    let nestedCount = 0
    for (const table of tables) {
      const nestedTables = table.querySelectorAll("w\\:tbl, tbl")
      nestedCount += nestedTables.length
    }
    if (nestedCount > 0) {
      features.set("NestedTables", {
        name: "NestedTables",
        classification: "PARTIALLY_SUPPORTED",
        severity: "LOW",
        description: "Document contains nested tables which may have limited support",
        count: nestedCount,
      })
    }
  }

  /**
   * Detect images
   */
  private detectImages(doc: Document, features: Map<string, DetectedFeature>): void {
    const inlineImages = doc.querySelectorAll("w\\:drawing, drawing")
    const floatingImages = doc.querySelectorAll("w\\:anchor, anchor")
    const totalImages = inlineImages.length + floatingImages.length

    features.set("Images", {
      name: "Images",
      classification: "SUPPORTED",
      severity: "INFO",
      description: "Document contains images",
      count: totalImages,
    })

    if (floatingImages.length > 0) {
      features.set("FloatingImages", {
        name: "FloatingImages",
        classification: "PARTIALLY_SUPPORTED",
        severity: "MEDIUM",
        description: "Document contains floating images which may have limited support",
        count: floatingImages.length,
      })
    }
  }

  /**
   * Detect text boxes
   */
  private detectTextBoxes(doc: Document, features: Map<string, DetectedFeature>): void {
    const textBoxes = doc.querySelectorAll("w\\:txbxContent, txbxContent")
    if (textBoxes.length > 0) {
      features.set("TextBoxes", {
        name: "TextBoxes",
        classification: "PARTIALLY_SUPPORTED",
        severity: "MEDIUM",
        description: "Document contains text boxes which may have limited support",
        count: textBoxes.length,
      })
    }
  }

  /**
   * Detect shapes
   */
  private detectShapes(doc: Document, features: Map<string, DetectedFeature>): void {
    const shapes = doc.querySelectorAll("mc\\:AlternateContent, AlternateContent")
    if (shapes.length > 0) {
      features.set("Shapes", {
        name: "Shapes",
        classification: "PARTIALLY_SUPPORTED",
        severity: "MEDIUM",
        description: "Document contains shapes which may have limited support",
        count: shapes.length,
      })
    }
  }

  /**
   * Detect DrawingML objects
   */
  private detectDrawingMl(doc: Document, features: Map<string, DetectedFeature>): void {
    const drawingMl = doc.querySelectorAll("wsp\\:wsp, wsp, wp\\:anchor, wp:inline")
    if (drawingMl.length > 0) {
      features.set("DrawingMlObjects", {
        name: "DrawingMlObjects",
        classification: "PARTIALLY_SUPPORTED",
        severity: "MEDIUM",
        description: "Document contains DrawingML objects which may have limited support",
        count: drawingMl.length,
      })
    }
  }

  /**
   * Detect comments
   */
  private detectComments(
    doc: Document,
    _documentData: WordDocumentData,
    features: Map<string, DetectedFeature>
  ): void {
    const commentRefs = doc.querySelectorAll("w\\:commentReference, commentReference")
    features.set("Comments", {
      name: "Comments",
      classification: "SUPPORTED",
      severity: "INFO",
      description: "Document contains comments",
      count: commentRefs.length,
    })
  }

  /**
   * Detect track changes
   */
  private detectTrackChanges(doc: Document, features: Map<string, DetectedFeature>): void {
    const insertions = doc.querySelectorAll("w\\:ins, ins")
    const deletions = doc.querySelectorAll("w\\:del, del")
    const count = insertions.length + deletions.length
    if (count > 0) {
      features.set("TrackChanges", {
        name: "TrackChanges",
        classification: "PARTIALLY_SUPPORTED",
        severity: "MEDIUM",
        description: "Document contains track changes which may have limited support",
        count,
      })
    }
  }

  /**
   * Detect content controls
   */
  private detectContentControls(doc: Document, features: Map<string, DetectedFeature>): void {
    const sdt = doc.querySelectorAll("w\\:sdt, sdt")
    if (sdt.length > 0) {
      features.set("ContentControls", {
        name: "ContentControls",
        classification: "SUPPORTED",
        severity: "INFO",
        description: "Document contains content controls",
        count: sdt.length,
      })
    }
  }

  /**
   * Detect custom styles
   */
  private detectStyles(
    documentData: WordDocumentData,
    features: Map<string, DetectedFeature>
  ): void {
    if (documentData.stylesXml) {
      const stylesDoc = this.parseXml(documentData.stylesXml)
      const styles = stylesDoc.querySelectorAll("w\\:style, style")
      features.set("CustomStyles", {
        name: "CustomStyles",
        classification: "SUPPORTED",
        severity: "INFO",
        description: "Document contains custom styles",
        count: styles.length,
      })

      // Check for embedded fonts
      if (documentData.stylesXml.includes("w:embedRegular") || documentData.stylesXml.includes("w:embedBold")) {
        features.set("EmbeddedFonts", {
          name: "EmbeddedFonts",
          classification: "PARTIALLY_SUPPORTED",
          severity: "MEDIUM",
          description: "Document contains embedded fonts which may have limited support",
          count: 1,
        })
      }
    }
  }

  /**
   * Detect numbering
   */
  private detectNumbering(
    documentData: WordDocumentData,
    features: Map<string, DetectedFeature>
  ): void {
    if (documentData.numberingXml) {
      const numberingDoc = this.parseXml(documentData.numberingXml)
      const lists = numberingDoc.querySelectorAll("w\\:abstractNum, abstractNum")
      if (lists.length > 0) {
        const numbered = lists.length
        const bulleted = lists.length
        features.set("NumberedLists", {
          name: "NumberedLists",
          classification: "SUPPORTED",
          severity: "INFO",
          description: "Document contains numbered lists",
          count: numbered,
        })
        features.set("BulletedLists", {
          name: "BulletedLists",
          classification: "SUPPORTED",
          severity: "INFO",
          description: "Document contains bulleted lists",
          count: bulleted,
        })
      }
    }
  }

  /**
   * Detect themes
   */
  private detectThemes(
    documentData: WordDocumentData,
    features: Map<string, DetectedFeature>
  ): void {
    if (documentData.themeXml) {
      features.set("Themes", {
        name: "Themes",
        classification: "SUPPORTED",
        severity: "INFO",
        description: "Document contains theme definitions",
        count: 1,
      })
    }
  }

  /**
   * Detect equations
   */
  private detectEquations(doc: Document, features: Map<string, DetectedFeature>): void {
    const equations = doc.querySelectorAll("m\\:oMath, oMath")
    if (equations.length > 0) {
      features.set("Equations", {
        name: "Equations",
        classification: "PARTIALLY_SUPPORTED",
        severity: "MEDIUM",
        description: "Document contains equations which may have limited support",
        count: equations.length,
      })
    }
  }

  /**
   * Detect SmartArt
   */
  private detectSmartArt(doc: Document, features: Map<string, DetectedFeature>): void {
    const smartArt = doc.querySelectorAll("dgm\\:relIds, relIds")
    if (smartArt.length > 0) {
      features.set("SmartArt", {
        name: "SmartArt",
        classification: "PARTIALLY_SUPPORTED",
        severity: "MEDIUM",
        description: "Document contains SmartArt which may have limited support",
        count: smartArt.length,
      })
    }
  }

  /**
   * Detect charts
   */
  private detectCharts(doc: Document, features: Map<string, DetectedFeature>): void {
    const charts = doc.querySelectorAll("c\\:chart, chart")
    if (charts.length > 0) {
      features.set("Charts", {
        name: "Charts",
        classification: "PARTIALLY_SUPPORTED",
        severity: "MEDIUM",
        description: "Document contains charts which may have limited support",
        count: charts.length,
      })
    }
  }

  /**
   * Detect MathML
   */
  private detectMath(doc: Document, features: Map<string, DetectedFeature>): void {
    const mathElements = doc.querySelectorAll("m\\:rad, m\\:f, m\\:func, m\\:acc")
    if (mathElements.length > 0) {
      features.set("MathML", {
        name: "MathML",
        classification: "PARTIALLY_SUPPORTED",
        severity: "MEDIUM",
        description: "Document contains MathML equations which may have limited support",
        count: mathElements.length,
      })
    }
  }

  /**
   * Detect lists
   */
  private detectLists(doc: Document, features: Map<string, DetectedFeature>): void {
    const listItems = doc.querySelectorAll("w\\:numPr, numPr")
    if (listItems.length > 0 && !features.has("NumberedLists")) {
      features.set("NumberedLists", {
        name: "NumberedLists",
        classification: "SUPPORTED",
        severity: "INFO",
        description: "Document contains list items",
        count: listItems.length,
      })
    }
  }

  /**
   * Detect formatting
   */
  private detectFormatting(doc: Document, features: Map<string, DetectedFeature>): void {
    // Text alignment
    const alignments = doc.querySelectorAll("w\\:jc, jc")
    if (alignments.length > 0) {
      features.set("TextAlignment", {
        name: "TextAlignment",
        classification: "SUPPORTED",
        severity: "INFO",
        description: "Document contains text alignment settings",
        count: alignments.length,
      })
    }

    // Paragraph spacing
    const spacing = doc.querySelectorAll("w\\:spacing, spacing")
    if (spacing.length > 0) {
      features.set("ParagraphSpacing", {
        name: "ParagraphSpacing",
        classification: "SUPPORTED",
        severity: "INFO",
        description: "Document contains paragraph spacing",
        count: spacing.length,
      })
    }

    // Borders
    const borders = doc.querySelectorAll("w\\:pBdr, pBdr, w\\:tcBorders, tcBorders")
    if (borders.length > 0) {
      features.set("Borders", {
        name: "Borders",
        classification: "SUPPORTED",
        severity: "INFO",
        description: "Document contains border formatting",
        count: borders.length,
      })
    }

    // Shading
    const shading = doc.querySelectorAll("w\\:shd, shd")
    if (shading.length > 0) {
      features.set("Shading", {
        name: "Shading",
        classification: "SUPPORTED",
        severity: "INFO",
        description: "Document contains shading",
        count: shading.length,
      })
    }
  }

  /**
   * Detect document protection
   */
  private detectDocumentProtection(doc: Document, features: Map<string, DetectedFeature>): void {
    const protection = doc.querySelector("w\\:documentProtection, documentProtection")
    if (protection) {
      features.set("DocumentProtection", {
        name: "DocumentProtection",
        classification: "PARTIALLY_SUPPORTED",
        severity: "MEDIUM",
        description: "Document has protection enabled which may affect conversion",
        count: 1,
      })
    }
  }

  /**
   * Build the feature detection result
   */
  private buildResult(features: Map<string, DetectedFeature>): FeatureDetectionResult {
    // Add unknown features
    for (const featureName of ALL_WORD_FEATURES) {
      if (!features.has(featureName)) {
        features.set(featureName, {
          name: featureName,
          classification: "UNKNOWN",
          severity: "INFO",
          description: `${featureName} not detected in document`,
          count: 0,
        })
      }
    }

    const allFeatures = Array.from(features.values())

    return {
      features: allFeatures,
      supportedCount: allFeatures.filter((f) => f.classification === "SUPPORTED").length,
      partiallySupportedCount: allFeatures.filter((f) => f.classification === "PARTIALLY_SUPPORTED").length,
      unsupportedCount: allFeatures.filter((f) => f.classification === "UNSUPPORTED").length,
      unknownCount: allFeatures.filter((f) => f.classification === "UNKNOWN").length,
    }
  }
}
