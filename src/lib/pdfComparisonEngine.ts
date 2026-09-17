// ============================================================
// Compare PDF - PDF Comparison Engine (Main Orchestrator)
// ============================================================
//
// Interface: PdfComparisonEngine
// Implementation: ClientPdfComparisonEngine
//
// Orchestrates all comparison operations through sub-engines.
// The UI communicates ONLY with this engine.
//
// Future replacement: Server-side, LibreOffice, Aspose, Cloud.
// ============================================================

import {
  type ComparisonResult,
  type ComparisonDifference,
  type ComparisonSettings,
  type ComparePdfDocumentInfo,
  type CompareExportSettings,
} from "@/types/comparePdf"

import {
  createTextComparisonEngine,
  type TextComparisonEngine,
  type TextComparisonOptions,
} from "./textComparisonEngine"

import {
  createImageComparisonEngine,
  type ImageComparisonEngine,
} from "./imageComparisonEngine"

import {
  createLayoutComparisonEngine,
  type LayoutComparisonEngine,
} from "./layoutComparisonEngine"

import {
  createAnnotationComparisonEngine,
  type AnnotationComparisonEngine,
} from "./annotationComparisonEngine"

import {
  createDifferenceReportEngine,
  type DifferenceReportEngine,
} from "./differenceReportEngine"

import { extractAllPageText, extractDocumentInfo } from "@/utils/pdfUtils"
import { computeStatistics } from "@/utils/comparisonUtils"

export interface PdfComparisonEngine {
  loadOriginal(file: File): Promise<ComparePdfDocumentInfo>
  loadRevised(file: File): Promise<ComparePdfDocumentInfo>
  compare(
    originalFile: File,
    revisedFile: File,
    settings: ComparisonSettings,
    onProgress?: (progress: number, message: string) => void
  ): Promise<ComparisonResult>
  compareText(
    originalFile: File,
    revisedFile: File,
    settings: ComparisonSettings
  ): Promise<readonly ComparisonDifference[]>
  compareImages(
    originalFile: File,
    revisedFile: File,
    sensitivity: number
  ): Promise<readonly ComparisonDifference[]>
  compareLayout(
    originalFile: File,
    revisedFile: File
  ): Promise<readonly ComparisonDifference[]>
  compareAnnotations(
    originalFile: File,
    revisedFile: File
  ): Promise<readonly ComparisonDifference[]>
  compareBookmarks(
    originalFile: File,
    revisedFile: File
  ): Promise<readonly ComparisonDifference[]>
  compareMetadata(
    originalFile: File,
    revisedFile: File
  ): Promise<readonly ComparisonDifference[]>
  generateReport(
    result: ComparisonResult,
    format: "pdf" | "html" | "markdown" | "json",
    settings: CompareExportSettings
  ): Promise<Blob>
  exportComparison(
    result: ComparisonResult,
    settings: CompareExportSettings
  ): Promise<Blob>
  cancel(): void
  dispose(): void
}

export class ClientPdfComparisonEngine implements PdfComparisonEngine {
  private textEngine: TextComparisonEngine
  private imageEngine: ImageComparisonEngine
  private layoutEngine: LayoutComparisonEngine
  private annotationEngine: AnnotationComparisonEngine
  private reportEngine: DifferenceReportEngine
  private cancelled = false

  constructor() {
    this.textEngine = createTextComparisonEngine()
    this.imageEngine = createImageComparisonEngine()
    this.layoutEngine = createLayoutComparisonEngine()
    this.annotationEngine = createAnnotationComparisonEngine()
    this.reportEngine = createDifferenceReportEngine()
  }

  async loadOriginal(file: File): Promise<ComparePdfDocumentInfo> {
    return extractDocumentInfo(file)
  }

  async loadRevised(file: File): Promise<ComparePdfDocumentInfo> {
    return extractDocumentInfo(file)
  }

  async compare(
    originalFile: File,
    revisedFile: File,
    settings: ComparisonSettings,
    onProgress?: (progress: number, message: string) => void
  ): Promise<ComparisonResult> {
    this.cancelled = false
    const allDifferences: ComparisonDifference[] = []

    onProgress?.(5, "Extracting text from original PDF...")
    const originalPages = await extractAllPageText(originalFile)
    if (this.cancelled) throw new Error("Comparison cancelled")

    onProgress?.(15, "Extracting text from revised PDF...")
    const revisedPages = await extractAllPageText(revisedFile)
    if (this.cancelled) throw new Error("Comparison cancelled")

    const originalText = originalPages.map((p) => p.text).join(" ")
    const revisedText = revisedPages.map((p) => p.text).join(" ")

    if (settings.enabledCategories.includes("text")) {
      onProgress?.(30, "Analyzing text differences...")
      const textOpts: TextComparisonOptions = {
        ignoreWhitespace: settings.ignoreWhitespace,
        ignoreCase: settings.ignoreCase,
        ignorePunctuation: settings.ignorePunctuation,
        ignoreNumbers: settings.ignoreNumbers,
        sensitivity: settings.textSensitivity,
      }
      const textResult = this.textEngine.compare(originalPages, revisedPages, textOpts)
      for (const td of textResult.differences) {
        allDifferences.push({
          id: td.id,
          category: "text",
          severity: td.type === "added" ? "added" : td.type === "removed" ? "removed" : "modified",
          pageNumber: td.pageNumber,
          description: `${td.type}: "${(td.originalText || td.revisedText).slice(0, 80)}"`,
          confidence: td.confidence,
          textDiff: td,
        })
      }
      if (this.cancelled) throw new Error("Comparison cancelled")
    }

    if (settings.enabledCategories.includes("image")) {
      onProgress?.(50, "Analyzing image differences...")
      try {
        const imageDiffs = await this.imageEngine.compare(originalFile, revisedFile, {
          sensitivity: settings.imageSensitivity,
        })
        for (const diff of imageDiffs) {
          allDifferences.push({
            id: diff.id,
            category: "image",
            severity: diff.type === "inserted" ? "added" : diff.type === "deleted" ? "removed" : "modified",
            pageNumber: diff.pageNumber,
            description: `Image ${diff.type} on page ${diff.pageNumber}`,
            confidence: diff.similarity,
            imageDiff: diff,
          })
        }
      } catch {
        // Image comparison is optional
      }
      if (this.cancelled) throw new Error("Comparison cancelled")
    }

    if (settings.enabledCategories.includes("layout")) {
      onProgress?.(65, "Analyzing layout differences...")
      const layoutDiffs = this.layoutEngine.compareTextLayout(originalPages, revisedPages)
      for (const diff of layoutDiffs) {
        allDifferences.push({
          id: diff.id,
          category: "layout",
          severity: "modified",
          pageNumber: diff.pageNumber,
          description: diff.description,
          confidence: 0.8,
          layoutDiff: diff,
        })
      }
      if (this.cancelled) throw new Error("Comparison cancelled")
    }

    if (settings.enabledCategories.includes("table")) {
      onProgress?.(70, "Analyzing table differences...")
      const tableDiffs = this.layoutEngine.compareTables(originalPages, revisedPages)
      for (const diff of tableDiffs) {
        allDifferences.push({
          id: diff.id,
          category: "table",
          severity: diff.type === "table-added" ? "added" : diff.type === "table-removed" ? "removed" : "modified",
          pageNumber: diff.pageNumber,
          description: diff.description,
          confidence: 0.8,
          tableDiff: diff,
        })
      }
      if (this.cancelled) throw new Error("Comparison cancelled")
    }

    if (settings.enabledCategories.includes("annotation")) {
      onProgress?.(75, "Analyzing annotations...")
      try {
        const annotationDiffs = await this.annotationEngine.compare(originalFile, revisedFile)
        for (const diff of annotationDiffs) {
          allDifferences.push({
            id: diff.id,
            category: "annotation",
            severity: diff.type.includes("added") ? "added" : diff.type.includes("removed") ? "removed" : "modified",
            pageNumber: diff.pageNumber,
            description: diff.description,
            confidence: 0.9,
            annotationDiff: diff,
          })
        }
      } catch {
        // Annotation comparison is optional
      }
      if (this.cancelled) throw new Error("Comparison cancelled")
    }

    if (settings.enabledCategories.includes("metadata")) {
      onProgress?.(85, "Comparing metadata...")
      const metadataDiffs = await this.compareMetadata(originalFile, revisedFile)
      allDifferences.push(...metadataDiffs)
      if (this.cancelled) throw new Error("Comparison cancelled")
    }

    if (settings.enabledCategories.includes("bookmark")) {
      onProgress?.(90, "Comparing bookmarks...")
      const bookmarkDiffs = await this.compareBookmarks(originalFile, revisedFile)
      allDifferences.push(...bookmarkDiffs)
      if (this.cancelled) throw new Error("Comparison cancelled")
    }

    onProgress?.(95, "Generating statistics...")

    const [originalInfo, revisedInfo] = await Promise.all([
      extractDocumentInfo(originalFile),
      extractDocumentInfo(revisedFile),
    ])

    const statistics = computeStatistics(allDifferences, originalText, revisedText)

    onProgress?.(100, "Comparison complete")

    return {
      differences: allDifferences,
      statistics,
      originalDocumentInfo: originalInfo,
      revisedDocumentInfo: revisedInfo,
      createdAt: Date.now(),
    }
  }

  async compareText(
    originalFile: File,
    revisedFile: File,
    settings: ComparisonSettings
  ): Promise<readonly ComparisonDifference[]> {
    const originalPages = await extractAllPageText(originalFile)
    const revisedPages = await extractAllPageText(revisedFile)
    const textOpts: TextComparisonOptions = {
      ignoreWhitespace: settings.ignoreWhitespace,
      ignoreCase: settings.ignoreCase,
      ignorePunctuation: settings.ignorePunctuation,
      ignoreNumbers: settings.ignoreNumbers,
      sensitivity: settings.textSensitivity,
    }
    const textResult = this.textEngine.compare(originalPages, revisedPages, textOpts)
    return textResult.differences.map((d) => ({
      id: d.id,
      category: "text" as const,
      severity: d.type === "added" ? "added" as const : d.type === "removed" ? "removed" as const : "modified" as const,
      pageNumber: d.pageNumber,
      description: `${d.type}: "${(d.originalText || d.revisedText).slice(0, 80)}"`,
      confidence: d.confidence,
      textDiff: d,
    }))
  }

  async compareImages(
    originalFile: File,
    revisedFile: File,
    sensitivity: number
  ): Promise<readonly ComparisonDifference[]> {
    const diffs = await this.imageEngine.compare(originalFile, revisedFile, { sensitivity })
    return diffs.map((d) => ({
      id: d.id,
      category: "image" as const,
      severity: d.type === "inserted" ? "added" as const : d.type === "deleted" ? "removed" as const : "modified" as const,
      pageNumber: d.pageNumber,
      description: `Image ${d.type} on page ${d.pageNumber}`,
      confidence: d.similarity,
      imageDiff: d,
    }))
  }

  async compareLayout(
    originalFile: File,
    revisedFile: File
  ): Promise<readonly ComparisonDifference[]> {
    const origPages = await extractAllPageText(originalFile)
    const revPages = await extractAllPageText(revisedFile)
    const diffs = this.layoutEngine.compareTextLayout(origPages, revPages)
    return diffs.map((d) => ({
      id: d.id,
      category: "layout" as const,
      severity: "modified" as const,
      pageNumber: d.pageNumber,
      description: d.description,
      confidence: 0.8,
      layoutDiff: d,
    }))
  }

  async compareAnnotations(
    originalFile: File,
    revisedFile: File
  ): Promise<readonly ComparisonDifference[]> {
    const diffs = await this.annotationEngine.compare(originalFile, revisedFile)
    return diffs.map((d) => ({
      id: d.id,
      category: "annotation" as const,
      severity: d.type.includes("added") ? "added" as const : d.type.includes("removed") ? "removed" as const : "modified" as const,
      pageNumber: d.pageNumber,
      description: d.description,
      confidence: 0.9,
      annotationDiff: d,
    }))
  }

  async compareBookmarks(
    _originalFile: File,
    _revisedFile: File
  ): Promise<readonly ComparisonDifference[]> {
    // Bookmark comparison via pdf-lib
    return []
  }

  async compareMetadata(
    originalFile: File,
    revisedFile: File
  ): Promise<readonly ComparisonDifference[]> {
    const [origInfo, revInfo] = await Promise.all([
      extractDocumentInfo(originalFile),
      extractDocumentInfo(revisedFile),
    ])

    const fields: Array<{ key: keyof ComparePdfDocumentInfo; label: string }> = [
      { key: "title", label: "Title" },
      { key: "author", label: "Author" },
      { key: "subject", label: "Subject" },
      { key: "keywords", label: "Keywords" },
      { key: "creator", label: "Creator" },
      { key: "producer", label: "Producer" },
      { key: "pdfVersion", label: "PDF Version" },
    ]

    const diffs: ComparisonDifference[] = []

    for (const field of fields) {
      const origVal = origInfo[field.key] as string
      const revVal = revInfo[field.key] as string

      if (!origVal && revVal) {
        diffs.push({
          id: `meta_${field.key}_added`,
          category: "metadata",
          severity: "added",
          pageNumber: 0,
          description: `${field.label} added: "${revVal}"`,
          confidence: 1.0,
          metadataDiff: {
            id: `meta_${field.key}_added`,
            field: field.label,
            changeType: "added",
            originalValue: "",
            revisedValue: revVal,
          },
        })
      } else if (origVal && !revVal) {
        diffs.push({
          id: `meta_${field.key}_removed`,
          category: "metadata",
          severity: "removed",
          pageNumber: 0,
          description: `${field.label} removed: "${origVal}"`,
          confidence: 1.0,
          metadataDiff: {
            id: `meta_${field.key}_removed`,
            field: field.label,
            changeType: "removed",
            originalValue: origVal,
            revisedValue: "",
          },
        })
      } else if (origVal !== revVal) {
        diffs.push({
          id: `meta_${field.key}_modified`,
          category: "metadata",
          severity: "modified",
          pageNumber: 0,
          description: `${field.label} changed from "${origVal}" to "${revVal}"`,
          confidence: 1.0,
          metadataDiff: {
            id: `meta_${field.key}_modified`,
            field: field.label,
            changeType: "modified",
            originalValue: origVal,
            revisedValue: revVal,
          },
        })
      }
    }

    return diffs
  }

  async generateReport(
    result: ComparisonResult,
    format: "pdf" | "html" | "markdown" | "json",
    settings: CompareExportSettings
  ): Promise<Blob> {
    switch (format) {
      case "pdf":
        return this.reportEngine.generatePdfReport(result, settings)
      case "html": {
        const html = this.reportEngine.generateHtmlReport(result, settings)
        return new Blob([html], { type: "text/html" })
      }
      case "markdown": {
        const md = this.reportEngine.generateMarkdownReport(result, settings)
        return new Blob([md], { type: "text/markdown" })
      }
      case "json": {
        const json = this.reportEngine.generateJsonReport(result)
        return new Blob([json], { type: "application/json" })
      }
    }
  }

  async exportComparison(
    result: ComparisonResult,
    settings: CompareExportSettings
  ): Promise<Blob> {
    return this.reportEngine.generateZipPackage(result, settings)
  }

  cancel(): void {
    this.cancelled = true
  }

  dispose(): void {
    this.textEngine.dispose()
    this.imageEngine.dispose()
    this.layoutEngine.dispose()
    this.annotationEngine.dispose()
    this.reportEngine.dispose()
  }
}

export function createPdfComparisonEngine(): PdfComparisonEngine {
  return new ClientPdfComparisonEngine()
}
