// ============================================================
// PDF Split Engine - Main Orchestrator
// ============================================================
//
// Interface: PdfSplitEngine
// Implementation: ClientPdfSplitEngine
//
// This is the primary engine that the UI interacts with.
// It coordinates the page manager, split processor, and export manager.
//
// Future replacement: Swap createPdfSplitEngine() to
// return a LibreOffice, Ghostscript, or Cloud-based implementation.
// ============================================================

import type {
  SplitSettings,
  SplitGroup,
  SplitRange,
  ConversionResult,
  PageInfo,
  Bookmark,
} from "@/types/splitPdf"
import {
  createPageManager,
  type PageManager,
} from "./pageManager"
import {
  createSplitProcessor,
  type SplitProcessor,
} from "./splitProcessor"
import {
  createExportManager,
  type ExportManager,
} from "./exportManager"

// --- Engine Interface ---

export interface PdfSplitEngine {
  /** Load a PDF file */
  loadPdf(file: File, password?: string): Promise<{
    pageCount: number
    pages: readonly PageInfo[]
    bookmarks: readonly Bookmark[]
  }>

  /** Render page thumbnails */
  renderThumbnails(
    file: File,
    pageIndices: readonly number[],
    maxWidth: number,
    maxHeight: number,
    password?: string
  ): Promise<readonly string[]>

  /** Detect blank pages */
  detectBlankPages(
    file: File,
    pageIndices: readonly number[],
    password?: string
  ): Promise<readonly number[]>

  /** Split by range */
  splitByRange(
    file: File,
    ranges: readonly SplitRange[],
    settings: SplitSettings,
    password?: string
  ): Promise<ConversionResult>

  /** Split every N pages */
  splitByInterval(
    file: File,
    interval: number,
    settings: SplitSettings,
    password?: string
  ): Promise<ConversionResult>

  /** Split into equal parts */
  splitIntoEqualParts(
    file: File,
    parts: number,
    settings: SplitSettings,
    password?: string
  ): Promise<ConversionResult>

  /** Extract selected pages */
  extractPages(
    file: File,
    pageIndices: readonly number[],
    settings: SplitSettings,
    password?: string
  ): Promise<ConversionResult>

  /** Split by groups */
  splitByGroups(
    file: File,
    groups: readonly SplitGroup[],
    settings: SplitSettings,
    password?: string
  ): Promise<ConversionResult>

  /** Export files */
  exportFiles(
    result: ConversionResult,
    settings: SplitSettings,
    onProgress?: (progress: number) => void
  ): Promise<void>

  /** Cancel ongoing operation */
  cancel(): void

  /** Release resources */
  dispose(): void
}

// --- Client Implementation ---

export class ClientPdfSplitEngine implements PdfSplitEngine {
  private pageManager: PageManager
  private processor: SplitProcessor
  private exporter: ExportManager
  private _abortController: AbortController | null = null

  constructor() {
    this.pageManager = createPageManager()
    this.processor = createSplitProcessor()
    this.exporter = createExportManager()
  }

  async loadPdf(file: File, password?: string): Promise<{
    pageCount: number
    pages: readonly PageInfo[]
    bookmarks: readonly Bookmark[]
  }> {
    return this.pageManager.loadPdf(file, password)
  }

  async renderThumbnails(
    file: File,
    pageIndices: readonly number[],
    maxWidth: number,
    maxHeight: number,
    password?: string
  ): Promise<readonly string[]> {
    const thumbnails: string[] = []

    for (const pageIndex of pageIndices) {
      try {
        const thumbnail = await this.pageManager.renderThumbnail(
          file,
          pageIndex,
          maxWidth,
          maxHeight,
          password
        )
        thumbnails.push(thumbnail)
      } catch {
        thumbnails.push("")
      }
    }

    return thumbnails
  }

  async detectBlankPages(
    file: File,
    pageIndices: readonly number[],
    password?: string
  ): Promise<readonly number[]> {
    return this.pageManager.detectBlankPages(file, pageIndices, 10, password)
  }

  async splitByRange(
    file: File,
    ranges: readonly SplitRange[],
    settings: SplitSettings,
    password?: string
  ): Promise<ConversionResult> {
    const files = await this.processor.splitByRange(file, ranges, settings, password)

    return {
      files,
      totalSize: files.reduce((sum, f) => sum + f.estimatedSize, 0),
      totalPages: files.reduce((sum, f) => sum + f.pageIndices.length, 0),
      groupCount: files.length,
    }
  }

  async splitByInterval(
    file: File,
    interval: number,
    settings: SplitSettings,
    password?: string
  ): Promise<ConversionResult> {
    const files = await this.processor.splitByInterval(file, interval, settings, password)

    return {
      files,
      totalSize: files.reduce((sum, f) => sum + f.estimatedSize, 0),
      totalPages: files.reduce((sum, f) => sum + f.pageIndices.length, 0),
      groupCount: files.length,
    }
  }

  async splitIntoEqualParts(
    file: File,
    parts: number,
    settings: SplitSettings,
    password?: string
  ): Promise<ConversionResult> {
    const files = await this.processor.splitIntoEqualParts(file, parts, settings, password)

    return {
      files,
      totalSize: files.reduce((sum, f) => sum + f.estimatedSize, 0),
      totalPages: files.reduce((sum, f) => sum + f.pageIndices.length, 0),
      groupCount: files.length,
    }
  }

  async extractPages(
    file: File,
    pageIndices: readonly number[],
    settings: SplitSettings,
    password?: string
  ): Promise<ConversionResult> {
    const files = await this.processor.extractPages(file, pageIndices, settings, password)

    return {
      files,
      totalSize: files.reduce((sum, f) => sum + f.estimatedSize, 0),
      totalPages: files.reduce((sum, f) => sum + f.pageIndices.length, 0),
      groupCount: files.length,
    }
  }

  async splitByGroups(
    file: File,
    groups: readonly SplitGroup[],
    settings: SplitSettings,
    password?: string
  ): Promise<ConversionResult> {
    const files = await this.processor.splitByGroups(file, groups, settings, password)

    return {
      files,
      totalSize: files.reduce((sum, f) => sum + f.estimatedSize, 0),
      totalPages: files.reduce((sum, f) => sum + f.pageIndices.length, 0),
      groupCount: files.length,
    }
  }

  async exportFiles(
    result: ConversionResult,
    settings: SplitSettings,
    onProgress?: (progress: number) => void
  ): Promise<void> {
    if (settings.outputFormat === "zip") {
      const zipBlob = await this.exporter.exportZip(result.files, "split_output.zip", onProgress)
      const url = URL.createObjectURL(zipBlob)
      const a = document.createElement("a")
      a.href = url
      a.download = "split_output.zip"
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
    } else {
      await this.exporter.exportIndividual(result.files, onProgress)
    }
  }

  cancel(): void {
    if (this._abortController) {
      this._abortController.abort()
      this._abortController = null
    }
  }

  dispose(): void {
    this.cancel()
    this.pageManager.dispose()
    this.processor.dispose()
    this.exporter.dispose()
  }
}

// --- Engine Factory ---

export function createPdfSplitEngine(): PdfSplitEngine {
  return new ClientPdfSplitEngine()
}
