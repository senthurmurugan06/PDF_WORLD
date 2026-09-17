// ============================================================
// PDF Page Management Engine - Main Orchestrator
// ============================================================
//
// Interface: PdfPageManagementEngine
// Implementation: ClientPdfPageManagementEngine
//
// Shared engine for: Remove Pages, Organize PDF, Split PDF,
// Extract Pages, Rotate PDF.
//
// Future replacement: Swap createPdfPageManagementEngine()
// to return a LibreOffice, Ghostscript, or Cloud implementation.
// ============================================================

import type {
  RemoveEngineDocumentData,
  RemovePagesSettings,
  RemoveOutputFile,
  PageState,
} from "@/types/removePages"
import {
  createRemovePageManager,
  type RemovePageManager,
} from "./removePageManager"
import {
  createRemoveProcessor,
  type RemoveProcessor,
} from "./removeProcessor"
import {
  createRemoveExportManager,
  type RemoveExportManager,
} from "./removeExportManager"

// --- Engine Interface ---

export interface PdfPageManagementEngine {
  /** Load a PDF file */
  loadPdf(file: File, password?: string): Promise<RemoveEngineDocumentData>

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

  /** Remove pages and produce output */
  removePages(
    file: File,
    pageStates: readonly PageState[],
    settings: RemovePagesSettings,
    password?: string
  ): Promise<RemoveOutputFile>

  /** Estimate output size */
  estimateOutputSize(
    file: File,
    pageStates: readonly PageState[],
    password?: string
  ): Promise<number>

  /** Export files (download) */
  exportFiles(
    files: readonly RemoveOutputFile[],
    format: "individual" | "zip",
    onProgress?: (progress: number) => void
  ): Promise<void>

  /** Cancel ongoing operation */
  cancel(): void

  /** Release resources */
  dispose(): void
}

// --- Client Implementation ---

export class ClientPdfPageManagementEngine implements PdfPageManagementEngine {
  private pageManager: RemovePageManager
  private processor: RemoveProcessor
  private exporter: RemoveExportManager

  constructor() {
    this.pageManager = createRemovePageManager()
    this.processor = createRemoveProcessor()
    this.exporter = createRemoveExportManager()
  }

  async loadPdf(file: File, password?: string): Promise<RemoveEngineDocumentData> {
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

  async removePages(
    file: File,
    pageStates: readonly PageState[],
    settings: RemovePagesSettings,
    password?: string
  ): Promise<RemoveOutputFile> {
    return this.processor.removePages(file, pageStates, settings, password)
  }

  async estimateOutputSize(
    file: File,
    pageStates: readonly PageState[],
    password?: string
  ): Promise<number> {
    return this.processor.estimateOutputSize(file, pageStates, password)
  }

  async exportFiles(
    files: readonly RemoveOutputFile[],
    format: "individual" | "zip",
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

let engineInstance: PdfPageManagementEngine | null = null

export function createPdfPageManagementEngine(): PdfPageManagementEngine {
  return new ClientPdfPageManagementEngine()
}

export function getPdfPageManagementEngine(): PdfPageManagementEngine {
  if (!engineInstance) {
    engineInstance = new ClientPdfPageManagementEngine()
  }
  return engineInstance
}
