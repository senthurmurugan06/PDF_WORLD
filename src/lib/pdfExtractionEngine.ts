// ============================================================
// PDF Extraction Engine - Main Orchestrator
// ============================================================
//
// Interface: PdfExtractionEngine
// Implementation: ClientPdfExtractionEngine
//
// Shared engine for: Extract Pages, Remove Pages, Split PDF,
// Organize PDF, Rotate PDF.
//
// Future replacement: Swap createPdfExtractionEngine()
// to return a LibreOffice, Ghostscript, or Cloud implementation.
// ============================================================

import type {
  ExtractionEngineDocumentData,
  ExtractionPagesSettings,
  ExtractionOutputFile,
  ExtractionGroup,
} from "@/types/extractPages"
import {
  createExtractionPageManager,
  type ExtractionPageManager,
} from "./extractionPageManager"
import {
  createExtractionProcessor,
  type ExtractionProcessor,
} from "./extractionProcessor"
import {
  createExtractionExportManager,
  type ExtractionExportManager,
} from "./extractionExportManager"

// --- Engine Interface ---

export interface PdfExtractionEngine {
  /** Load a PDF file */
  loadPdf(file: File, password?: string): Promise<ExtractionEngineDocumentData>

  /** Render page thumbnails */
  renderThumbnails(
    file: File,
    pageIndices: readonly number[],
    maxWidth: number,
    maxHeight: number,
    password?: string
  ): Promise<readonly string[]>

  /** Render a single page preview */
  renderPagePreview(
    file: File,
    pageIndex: number,
    width: number,
    height: number,
    password?: string
  ): Promise<string>

  /** Detect blank pages */
  detectBlankPages(
    file: File,
    pageIndices: readonly number[],
    threshold: number,
    password?: string
  ): Promise<readonly number[]>

  /** Extract pages as single PDF */
  extractAsSingle(
    file: File,
    pageIndices: readonly number[],
    settings: ExtractionPagesSettings,
    password?: string
  ): Promise<ExtractionOutputFile>

  /** Extract pages as separate PDFs per page */
  extractSeparatePerPage(
    file: File,
    pageIndices: readonly number[],
    settings: ExtractionPagesSettings,
    password?: string
  ): Promise<readonly ExtractionOutputFile[]>

  /** Extract pages as separate PDFs per group */
  extractSeparatePerGroup(
    file: File,
    groups: readonly ExtractionGroup[],
    settings: ExtractionPagesSettings,
    password?: string
  ): Promise<readonly ExtractionOutputFile[]>

  /** Extract pages as separate PDFs per range */
  extractSeparatePerRange(
    file: File,
    ranges: readonly { start: number; end: number; label: string }[],
    settings: ExtractionPagesSettings,
    password?: string
  ): Promise<readonly ExtractionOutputFile[]>

  /** Estimate output size */
  estimateOutputSize(
    file: File,
    pageIndices: readonly number[],
    password?: string
  ): Promise<number>

  /** Export files (download) */
  exportFiles(
    files: readonly ExtractionOutputFile[],
    format: "pdf" | "zip",
    onProgress?: (progress: number) => void
  ): Promise<void>

  /** Cancel ongoing operation */
  cancel(): void

  /** Release resources */
  dispose(): void
}

// --- Client Implementation ---

export class ClientPdfExtractionEngine implements PdfExtractionEngine {
  private pageManager: ExtractionPageManager
  private processor: ExtractionProcessor
  private exporter: ExtractionExportManager

  constructor() {
    this.pageManager = createExtractionPageManager()
    this.processor = createExtractionProcessor()
    this.exporter = createExtractionExportManager()
  }

  async loadPdf(file: File, password?: string): Promise<ExtractionEngineDocumentData> {
    return this.pageManager.loadPdf(file, password)
  }

  async renderThumbnails(
    file: File,
    pageIndices: readonly number[],
    maxWidth: number,
    maxHeight: number,
    password?: string
  ): Promise<readonly string[]> {
    return this.pageManager.renderThumbnails(file, pageIndices, maxWidth, maxHeight, password)
  }

  async renderPagePreview(
    file: File,
    pageIndex: number,
    width: number,
    height: number,
    password?: string
  ): Promise<string> {
    return this.pageManager.renderPagePreview(file, pageIndex, width, height, password)
  }

  async detectBlankPages(
    file: File,
    pageIndices: readonly number[],
    threshold: number,
    password?: string
  ): Promise<readonly number[]> {
    return this.pageManager.detectBlankPages(file, pageIndices, threshold, password)
  }

  async extractAsSingle(
    file: File,
    pageIndices: readonly number[],
    settings: ExtractionPagesSettings,
    password?: string
  ): Promise<ExtractionOutputFile> {
    return this.processor.extractAsSingle(file, pageIndices, settings, password)
  }

  async extractSeparatePerPage(
    file: File,
    pageIndices: readonly number[],
    settings: ExtractionPagesSettings,
    password?: string
  ): Promise<readonly ExtractionOutputFile[]> {
    return this.processor.extractSeparatePerPage(file, pageIndices, settings, password)
  }

  async extractSeparatePerGroup(
    file: File,
    groups: readonly ExtractionGroup[],
    settings: ExtractionPagesSettings,
    password?: string
  ): Promise<readonly ExtractionOutputFile[]> {
    return this.processor.extractSeparatePerGroup(file, groups, settings, password)
  }

  async extractSeparatePerRange(
    file: File,
    ranges: readonly { start: number; end: number; label: string }[],
    settings: ExtractionPagesSettings,
    password?: string
  ): Promise<readonly ExtractionOutputFile[]> {
    return this.processor.extractSeparatePerRange(file, ranges, settings, password)
  }

  async estimateOutputSize(
    file: File,
    pageIndices: readonly number[],
    password?: string
  ): Promise<number> {
    return this.processor.estimateOutputSize(file, pageIndices, password)
  }

  async exportFiles(
    files: readonly ExtractionOutputFile[],
    format: "pdf" | "zip",
    onProgress?: (progress: number) => void
  ): Promise<void> {
    return this.exporter.exportFiles(files, format, onProgress)
  }

  cancel(): void {
    this.processor.dispose()
  }

  dispose(): void {
    this.pageManager.dispose()
    this.processor.dispose()
    this.exporter.dispose()
  }
}

// --- Engine Factory ---

let engineInstance: PdfExtractionEngine | null = null

export function createPdfExtractionEngine(): PdfExtractionEngine {
  return new ClientPdfExtractionEngine()
}

export function getPdfExtractionEngine(): PdfExtractionEngine {
  if (!engineInstance) {
    engineInstance = new ClientPdfExtractionEngine()
  }
  return engineInstance
}
