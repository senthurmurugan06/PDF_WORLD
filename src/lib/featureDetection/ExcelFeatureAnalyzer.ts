// ============================================================
// Excel Feature Analyzer
// Parses Excel document XML to detect features
// ============================================================

import type {
  DetectedFeature,
  FeatureDetectionResult,
} from "./FeatureTypes"

interface ExcelDocumentData {
  readonly workbookXml: string
  readonly stylesXml?: string
  readonly sharedStringsXml?: string
  readonly worksheets: readonly { name: string; xml: string }[]
  readonly relsXml: string
  readonly contentTypesXml: string
  readonly mediaFiles: readonly string[]
}

const ALL_EXCEL_FEATURES: readonly string[] = [
  "Worksheets", "HiddenSheets", "VeryHiddenSheets", "MergedCells",
  "ConditionalFormatting", "Charts", "PivotTables", "PivotCharts",
  "Tables", "Formulas", "ArrayFormulas", "ExternalLinks", "NamedRanges",
  "Images", "Comments", "ThreadedComments", "CellNotes", "FreezePanes",
  "PrintAreas", "PageBreaks", "Macros", "DataValidation", "Slicers",
  "Timelines", "EmbeddedObjects", "Protection", "CellStyles",
  "NumberFormats", "DateFormats", "CurrencyFormats", "PercentageFormats",
  "CustomNumberFormats", "AutoFilter", "Sort", "Subtotals", "Grouping",
  "Outlines", "Sparklines", "DataBars", "ColorScales", "IconSets",
  "Top10", "AboveAverage", "Unique", "Duplicate", "ContainsText",
  "CellSize", "RowHeight", "ColumnWidth", "PrintTitles", "PrintGridlines",
  "PrintHeadings", "HeaderFooter", "PageSetup", "CustomViews", "Scenarios",
  "GoalSeek", "Solver", "WhatIfAnalysis", "DataTables", "Consolidation",
  "LinkSources", "ODS", "CSV", "RTF", "WebQuery", "DatabaseQuery",
  "PivotCache", "CubeFunctions", "XLookup", "XMatch", "FilterFunctions",
  "DynamicArrays", "Lambda", "Let", "Reduce", "Map", "ChooseCols",
  "Vstack", "Hstack", "ToCol", "Filter", "Sort",
]

export class ExcelFeatureAnalyzer {
  /**
   * Analyze an Excel document
   */
  async analyzeDocument(
    documentData: ExcelDocumentData
  ): Promise<FeatureDetectionResult> {
    const features = new Map<string, DetectedFeature>()

    // Detect workbook-level features
    this.detectWorkbookFeatures(documentData, features)

    // Detect worksheet-level features
    for (const worksheet of documentData.worksheets) {
      const wsDoc = this.parseXml(worksheet.xml)
      this.detectWorksheetFeatures(wsDoc, features)
    }

    // Detect media
    this.detectMedia(documentData.mediaFiles, features)

    return this.buildResult(features)
  }

  /**
   * Parse XML
   */
  private parseXml(xml: string): Document {
    if (typeof DOMParser !== "undefined") {
      return new DOMParser().parseFromString(xml, "application/xml")
    }
    return { documentElement: null } as unknown as Document
  }

  /**
   * Detect workbook-level features
   */
  private detectWorkbookFeatures(
    documentData: ExcelDocumentData,
    features: Map<string, DetectedFeature>
  ): void {
    const wbDoc = this.parseXml(documentData.workbookXml)

    // Worksheets
    const sheets = wbDoc.querySelectorAll("w\\:sheet, sheet")
    features.set("Worksheets", {
      name: "Worksheets",
      classification: "SUPPORTED",
      severity: "INFO",
      description: "Workbook contains worksheets",
      count: sheets.length,
    })

    // Hidden sheets
    let hiddenCount = 0
    let veryHiddenCount = 0
    for (const sheet of sheets) {
      const state = sheet.getAttribute("w\\:state") || sheet.getAttribute("state")
      if (state === "hidden") hiddenCount++
      else if (state === "veryHidden") veryHiddenCount++
    }
    if (hiddenCount > 0) {
      features.set("HiddenSheets", {
        name: "HiddenSheets",
        classification: "SUPPORTED",
        severity: "INFO",
        description: "Workbook contains hidden sheets",
        count: hiddenCount,
      })
    }
    if (veryHiddenCount > 0) {
      features.set("VeryHiddenSheets", {
        name: "VeryHiddenSheets",
        classification: "SUPPORTED",
        severity: "INFO",
        description: "Workbook contains very hidden sheets",
        count: veryHiddenCount,
      })
    }

    // External links
    if (documentData.workbookXml.includes("w:externalBook") || documentData.workbookXml.includes("externalBook")) {
      features.set("ExternalLinks", {
        name: "ExternalLinks",
        classification: "PARTIALLY_SUPPORTED",
        severity: "MEDIUM",
        description: "Workbook contains external links which may have limited support",
        count: 1,
      })
    }

    // Named ranges
    const definedNames = wbDoc.querySelectorAll("w\\:definedName, definedName")
    if (definedNames.length > 0) {
      features.set("NamedRanges", {
        name: "NamedRanges",
        classification: "SUPPORTED",
        severity: "INFO",
        description: "Workbook contains named ranges",
        count: definedNames.length,
      })
    }

    // Pivot tables
    if (documentData.workbookXml.includes("w:pivotTable") || documentData.workbookXml.includes("pivotTable")) {
      features.set("PivotTables", {
        name: "PivotTables",
        classification: "PARTIALLY_SUPPORTED",
        severity: "HIGH",
        description: "Workbook contains pivot tables which may have limited support",
        count: 1,
      })
    }

    // Pivot cache
    if (documentData.relsXml.includes("pivotCache") || documentData.workbookXml.includes("pivotCache")) {
      features.set("PivotCache", {
        name: "PivotCache",
        classification: "PARTIALLY_SUPPORTED",
        severity: "MEDIUM",
        description: "Workbook contains pivot cache",
        count: 1,
      })
    }

    // Macros
    if (documentData.relsXml.includes("vbaProject") || documentData.workbookXml.includes("vbaProject")) {
      features.set("Macros", {
        name: "Macros",
        classification: "UNSUPPORTED",
        severity: "HIGH",
        description: "Workbook contains VBA macros which are not supported",
        count: 1,
      })
    }

    // Protection
    if (documentData.workbookXml.includes("w:workbookProtection") || documentData.workbookXml.includes("workbookProtection")) {
      features.set("Protection", {
        name: "Protection",
        classification: "PARTIALLY_SUPPORTED",
        severity: "MEDIUM",
        description: "Workbook has protection enabled which may affect conversion",
        count: 1,
      })
    }
  }

  /**
   * Detect worksheet-level features
   */
  private detectWorksheetFeatures(
    wsDoc: Document,
    features: Map<string, DetectedFeature>
  ): void {
    // Merged cells
    const mergeCells = wsDoc.querySelectorAll("w\\:mergeCells, mergeCells mergeCell")
    const mergeCount = mergeCells.length > 0 ? mergeCells.length :
      (wsDoc.querySelector("w\\:mergeCells, mergeCells") as Element)?.getAttribute("w\\:count") || "0"
    if (Number(mergeCount) > 0) {
      const existing = features.get("MergedCells")
      features.set("MergedCells", {
        name: "MergedCells",
        classification: "SUPPORTED",
        severity: "INFO",
        description: "Worksheet contains merged cells",
        count: (existing?.count || 0) + Number(mergeCount),
      })
    }

    // Conditional formatting
    const conditionalFormatting = wsDoc.querySelectorAll("w\\:conditionalFormatting, conditionalFormatting")
    if (conditionalFormatting.length > 0) {
      features.set("ConditionalFormatting", {
        name: "ConditionalFormatting",
        classification: "PARTIALLY_SUPPORTED",
        severity: "MEDIUM",
        description: "Worksheet contains conditional formatting which may have limited support",
        count: conditionalFormatting.length,
      })
    }

    // Data validation
    const dataValidation = wsDoc.querySelectorAll("w\\:dataValidation, dataValidation")
    if (dataValidation.length > 0) {
      features.set("DataValidation", {
        name: "DataValidation",
        classification: "PARTIALLY_SUPPORTED",
        severity: "LOW",
        description: "Worksheet contains data validation which may have limited support",
        count: dataValidation.length,
      })
    }

    // Freeze panes
    const freezePanes = wsDoc.querySelectorAll("w\\:pane, pane")
    if (freezePanes.length > 0) {
      features.set("FreezePanes", {
        name: "FreezePanes",
        classification: "SUPPORTED",
        severity: "INFO",
        description: "Worksheet contains freeze panes",
        count: freezePanes.length,
      })
    }

    // Auto filter
    const autoFilter = wsDoc.querySelectorAll("w\\:autoFilter, autoFilter")
    if (autoFilter.length > 0) {
      features.set("AutoFilter", {
        name: "AutoFilter",
        classification: "SUPPORTED",
        severity: "INFO",
        description: "Worksheet contains auto filter",
        count: autoFilter.length,
      })
    }

    // Charts
    const charts = wsDoc.querySelectorAll("c\\:chart, chart")
    if (charts.length > 0) {
      features.set("Charts", {
        name: "Charts",
        classification: "PARTIALLY_SUPPORTED",
        severity: "MEDIUM",
        description: "Worksheet contains charts which may have limited support",
        count: charts.length,
      })
    }

    // Comments
    const comments = wsDoc.querySelectorAll("w\\:comment, comment")
    if (comments.length > 0) {
      features.set("Comments", {
        name: "Comments",
        classification: "SUPPORTED",
        severity: "INFO",
        description: "Worksheet contains comments",
        count: comments.length,
      })
    }

    // Formulas (check for formula cells)
    const cells = wsDoc.querySelectorAll("w\\:c, c")
    let formulaCount = 0
    let arrayFormulaCount = 0
    for (const cell of cells) {
      if (cell.querySelector("w\\:f, f")) formulaCount++
      if (cell.querySelector("w\\:f, f")?.textContent?.startsWith("{")) arrayFormulaCount++
    }
    if (formulaCount > 0) {
      features.set("Formulas", {
        name: "Formulas",
        classification: "SUPPORTED",
        severity: "INFO",
        description: "Worksheet contains formulas",
        count: formulaCount,
      })
    }
    if (arrayFormulaCount > 0) {
      features.set("ArrayFormulas", {
        name: "ArrayFormulas",
        classification: "PARTIALLY_SUPPORTED",
        severity: "LOW",
        description: "Worksheet contains array formulas which may have limited support",
        count: arrayFormulaCount,
      })
    }

    // Page breaks
    const pageBreaks = wsDoc.querySelectorAll("w\\:rowBreaks, w\\:colBreaks, rowBreaks, colBreaks")
    if (pageBreaks.length > 0) {
      features.set("PageBreaks", {
        name: "PageBreaks",
        classification: "SUPPORTED",
        severity: "INFO",
        description: "Worksheet contains page breaks",
        count: pageBreaks.length,
      })
    }

    // Print areas
    const printArea = wsDoc.querySelector("w\\:printArea, printArea")
    if (printArea) {
      features.set("PrintAreas", {
        name: "PrintAreas",
        classification: "SUPPORTED",
        severity: "INFO",
        description: "Worksheet contains print areas",
        count: 1,
      })
    }

    // Sort
    const sort = wsDoc.querySelectorAll("w\\:sort, sort")
    if (sort.length > 0) {
      features.set("Sort", {
        name: "Sort",
        classification: "SUPPORTED",
        severity: "INFO",
        description: "Worksheet contains sort configurations",
        count: sort.length,
      })
    }

    // Subtotals
    const subtotals = wsDoc.querySelectorAll("w\\:subtotals, subtotals")
    if (subtotals.length > 0) {
      features.set("Subtotals", {
        name: "Subtotals",
        classification: "SUPPORTED",
        severity: "INFO",
        description: "Worksheet contains subtotals",
        count: subtotals.length,
      })
    }

    // Outlines
    const outlines = wsDoc.querySelectorAll("w\\:outlinePr, outlinePr")
    if (outlines.length > 0) {
      features.set("Outlines", {
        name: "Outlines",
        classification: "SUPPORTED",
        severity: "INFO",
        description: "Worksheet contains outlines",
        count: outlines.length,
      })
    }

    // Slicers
    const slicers = wsDoc.querySelectorAll("xdr\\:slicer, slicer")
    if (slicers.length > 0) {
      features.set("Slicers", {
        name: "Slicers",
        classification: "PARTIALLY_SUPPORTED",
        severity: "MEDIUM",
        description: "Worksheet contains slicers which may have limited support",
        count: slicers.length,
      })
    }

    // Sparklines
    const sparklines = wsDoc.querySelectorAll("x14\\:sparklineGroup, sparklineGroup")
    if (sparklines.length > 0) {
      features.set("Sparklines", {
        name: "Sparklines",
        classification: "PARTIALLY_SUPPORTED",
        severity: "MEDIUM",
        description: "Worksheet contains sparklines which may have limited support",
        count: sparklines.length,
      })
    }

    // Images
    const images = wsDoc.querySelectorAll("xdr\\:blip, blip")
    if (images.length > 0) {
      features.set("Images", {
        name: "Images",
        classification: "SUPPORTED",
        severity: "INFO",
        description: "Worksheet contains images",
        count: images.length,
      })
    }

    // Tables
    const tables = wsDoc.querySelectorAll("w\\:table, table")
    if (tables.length > 0) {
      features.set("Tables", {
        name: "Tables",
        classification: "SUPPORTED",
        severity: "INFO",
        description: "Worksheet contains tables",
        count: tables.length,
      })
    }

    // Cell styles
    const cellStyles = wsDoc.querySelectorAll("w:\\:cellStyle, cellStyle")
    if (cellStyles.length > 0) {
      features.set("CellStyles", {
        name: "CellStyles",
        classification: "SUPPORTED",
        severity: "INFO",
        description: "Worksheet contains cell styles",
        count: cellStyles.length,
      })
    }

    // Number formats
    const numFmts = wsDoc.querySelectorAll("w:\\:numFmt, numFmt")
    if (numFmts.length > 0) {
      features.set("NumberFormats", {
        name: "NumberFormats",
        classification: "SUPPORTED",
        severity: "INFO",
        description: "Worksheet contains custom number formats",
        count: numFmts.length,
      })
    }

    // Grouping
    const grouping = wsDoc.querySelectorAll("w:\\:groupBy, groupBy")
    if (grouping.length > 0) {
      features.set("Grouping", {
        name: "Grouping",
        classification: "SUPPORTED",
        severity: "INFO",
        description: "Worksheet contains grouping configurations",
        count: grouping.length,
      })
    }
  }

  /**
   * Detect media files
   */
  private detectMedia(
    mediaFiles: readonly string[],
    features: Map<string, DetectedFeature>
  ): void {
    if (mediaFiles.length > 0) {
      features.set("Images", {
        name: "Images",
        classification: "SUPPORTED",
        severity: "INFO",
        description: "Workbook contains media files",
        count: mediaFiles.length,
      })
    }
  }

  /**
   * Build the feature detection result
   */
  private buildResult(features: Map<string, DetectedFeature>): FeatureDetectionResult {
    // Add unknown features
    for (const featureName of ALL_EXCEL_FEATURES) {
      if (!features.has(featureName)) {
        features.set(featureName, {
          name: featureName,
          classification: "UNKNOWN",
          severity: "INFO",
          description: `${featureName} not detected in workbook`,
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
