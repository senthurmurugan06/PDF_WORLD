// ============================================================
// PDF Document Engine - Main Orchestrator
// ============================================================
//
// Interface: PdfDocumentEngine
// Implementation: ClientPdfDocumentEngine
//
// Primary engine for Organize PDF. All page operations go through
// this engine. Future implementations can swap the client for a
// cloud, LibreOffice, or other backend without changing the UI.
//
// Sub-modules:
//   - PageManager: Load, render, detect blanks
//   - HistoryManager: Unlimited undo/redo
//   - SelectionManager: Page selection logic
//   - ThumbnailRenderer: Lazy thumbnail rendering with cache
//   - ExportManager: File download (individual or ZIP)
// ============================================================

import type {
  OrganizeEngineDocumentData,
  OrganizePdfSettings,
  OrganizeOutputFile,
  OrganizePageState,
} from "@/types/organizePdf"

import {
  createOrganizePageManager,
  type OrganizePageManager,
} from "./organizePageManager"
import {
  createOrganizeHistoryManager,
  type OrganizeHistoryManager,
} from "./organizeHistoryManager"
import {
  createOrganizeSelectionManager,
  type OrganizeSelectionManager,
} from "./organizeSelectionManager"
import {
  createOrganizeThumbnailRenderer,
  type OrganizeThumbnailRenderer,
} from "./organizeThumbnailRenderer"
import {
  createOrganizeExportManager,
  type OrganizeExportManager,
} from "./organizeExportManager"

// --- Engine Interface ---

export interface PdfDocumentEngine {
  /** Load a PDF file */
  loadPdf(file: File, password?: string): Promise<OrganizeEngineDocumentData>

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

  /** Rotate pages */
  rotatePages(
    file: File,
    pageIndices: readonly number[],
    rotations: readonly number[],
    settings: OrganizePdfSettings,
    password?: string
  ): Promise<OrganizeOutputFile>

  /** Delete pages (keep only active pages in order) */
  deletePages(
    file: File,
    pageStates: readonly OrganizePageState[],
    pageOrder: readonly number[],
    rotations: readonly number[],
    settings: OrganizePdfSettings,
    password?: string
  ): Promise<OrganizeOutputFile>

  /** Duplicate pages */
  duplicatePages(
    file: File,
    pageIndices: readonly number[],
    pageOrder: readonly number[],
    rotations: readonly number[],
    settings: OrganizePdfSettings,
    password?: string
  ): Promise<OrganizeOutputFile>

  /** Reorder pages */
  reorderPages(
    file: File,
    newOrder: readonly number[],
    rotations: readonly number[],
    settings: OrganizePdfSettings,
    password?: string
  ): Promise<OrganizeOutputFile>

  /** Save/rebuild the document with current page order and rotations */
  saveDocument(
    file: File,
    pageOrder: readonly number[],
    rotations: readonly number[],
    pageStates: readonly OrganizePageState[],
    settings: OrganizePdfSettings,
    password?: string
  ): Promise<OrganizeOutputFile>

  /** Export files (download) */
  exportFiles(
    files: readonly OrganizeOutputFile[],
    format: "individual" | "zip",
    onProgress?: (progress: number) => void
  ): Promise<void>

  /** Get history manager */
  getHistoryManager(): OrganizeHistoryManager

  /** Get selection manager */
  getSelectionManager(): OrganizeSelectionManager

  /** Get thumbnail renderer */
  getThumbnailRenderer(): OrganizeThumbnailRenderer

  /** Cancel ongoing operation */
  cancel(): void

  /** Release resources */
  dispose(): void
}

// --- Client Implementation ---

export class ClientPdfDocumentEngine implements PdfDocumentEngine {
  private pageManager: OrganizePageManager
  private historyManager: OrganizeHistoryManager
  private selectionManager: OrganizeSelectionManager
  private thumbnailRenderer: OrganizeThumbnailRenderer
  private exporter: OrganizeExportManager

  constructor() {
    this.pageManager = createOrganizePageManager()
    this.historyManager = createOrganizeHistoryManager()
    this.selectionManager = createOrganizeSelectionManager()
    this.thumbnailRenderer = createOrganizeThumbnailRenderer()
    this.exporter = createOrganizeExportManager()
  }

  async loadPdf(file: File, password?: string): Promise<OrganizeEngineDocumentData> {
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

  async rotatePages(
    file: File,
    _pageIndices: readonly number[],
    rotations: readonly number[],
    settings: OrganizePdfSettings,
    _password?: string
  ): Promise<OrganizeOutputFile> {
    const { PDFDocument } = await import("pdf-lib")
    const arrayBuffer = await file.arrayBuffer()
    const sourceDoc = await PDFDocument.load(arrayBuffer, { ignoreEncryption: true })
    const newDoc = await PDFDocument.create()

    const allIndices = Array.from({ length: sourceDoc.getPageCount() }, (_, i) => i)
    const copiedPages = await newDoc.copyPages(sourceDoc, allIndices)

    for (let i = 0; i < copiedPages.length; i++) {
      const page = copiedPages[i]
      const rotation = rotations[i] || 0
      if (rotation !== 0) {
        page.setRotation((page.getRotation().angle + rotation) as never)
      }
      newDoc.addPage(page)
    }

    this.copyMetadata(sourceDoc, newDoc, settings)

    const pdfBytes = await newDoc.save()
    const pdfArray = pdfBytes instanceof Uint8Array ? pdfBytes : new Uint8Array(pdfBytes as any)
    const blob = new Blob([pdfArray], { type: "application/pdf" })

    return {
      id: `org_${Date.now()}`,
      name: file.name,
      pageIndices: allIndices,
      estimatedSize: blob.size,
      blob,
      url: URL.createObjectURL(blob),
    }
  }

  async deletePages(
    file: File,
    pageStates: readonly OrganizePageState[],
    pageOrder: readonly number[],
    rotations: readonly number[],
    settings: OrganizePdfSettings,
    _password?: string
  ): Promise<OrganizeOutputFile> {
    return this.buildOutput(file, pageOrder, rotations, pageStates, settings)
  }

  async duplicatePages(
    file: File,
    _pageIndices: readonly number[],
    pageOrder: readonly number[],
    rotations: readonly number[],
    settings: OrganizePdfSettings,
    _password?: string
  ): Promise<OrganizeOutputFile> {
    return this.buildOutput(file, pageOrder, rotations, undefined, settings)
  }

  async reorderPages(
    file: File,
    newOrder: readonly number[],
    rotations: readonly number[],
    settings: OrganizePdfSettings,
    _password?: string
  ): Promise<OrganizeOutputFile> {
    return this.buildOutput(file, newOrder, rotations, undefined, settings)
  }

  async saveDocument(
    file: File,
    pageOrder: readonly number[],
    rotations: readonly number[],
    pageStates: readonly OrganizePageState[],
    settings: OrganizePdfSettings,
    _password?: string
  ): Promise<OrganizeOutputFile> {
    return this.buildOutput(file, pageOrder, rotations, pageStates, settings)
  }

  async exportFiles(
    files: readonly OrganizeOutputFile[],
    format: "individual" | "zip",
    onProgress?: (progress: number) => void
  ): Promise<void> {
    return this.exporter.exportFiles(files, format, onProgress)
  }

  getHistoryManager(): OrganizeHistoryManager {
    return this.historyManager
  }

  getSelectionManager(): OrganizeSelectionManager {
    return this.selectionManager
  }

  getThumbnailRenderer(): OrganizeThumbnailRenderer {
    return this.thumbnailRenderer
  }

  cancel(): void {
    // No long-running operations to cancel in client impl
  }

  dispose(): void {
    this.pageManager.dispose()
    this.historyManager.dispose()
    this.selectionManager.dispose()
    this.thumbnailRenderer.dispose()
    this.exporter.dispose()
  }

  // --- Private Helpers ---

  private async buildOutput(
    file: File,
    pageOrder: readonly number[],
    rotations: readonly number[],
    pageStates: readonly OrganizePageState[] | undefined,
    settings: OrganizePdfSettings
  ): Promise<OrganizeOutputFile> {
    const { PDFDocument } = await import("pdf-lib")
    const arrayBuffer = await file.arrayBuffer()
    const sourceDoc = await PDFDocument.load(arrayBuffer, { ignoreEncryption: true })
    const newDoc = await PDFDocument.create()

    const activeIndices = pageOrder.filter((idx) => {
      if (pageStates && pageStates[idx] === "removed") return false
      return idx >= 0 && idx < sourceDoc.getPageCount()
    })

    if (activeIndices.length > 0) {
      const copiedPages = await newDoc.copyPages(sourceDoc, activeIndices)
      for (let i = 0; i < copiedPages.length; i++) {
        const page = copiedPages[i]
        const originalIdx = activeIndices[i]
        const rotation = rotations[originalIdx] || 0
        if (rotation !== 0) {
          page.setRotation((page.getRotation().angle + rotation) as never)
        }
        newDoc.addPage(page)
      }
    }

    this.copyMetadata(sourceDoc, newDoc, settings)

    const pdfBytes = await newDoc.save()
    const pdfArray = pdfBytes instanceof Uint8Array ? pdfBytes : new Uint8Array(pdfBytes as any)
    const blob = new Blob([pdfArray], { type: "application/pdf" })
    const baseName = file.name.replace(/\.pdf$/i, "")

    return {
      id: `org_${Date.now()}`,
      name: `${baseName}_organized.pdf`,
      pageIndices: activeIndices,
      estimatedSize: blob.size,
      blob,
      url: URL.createObjectURL(blob),
    }
  }

  private copyMetadata(
    sourceDoc: Awaited<ReturnType<typeof import("pdf-lib").PDFDocument.load>>,
    newDoc: Awaited<ReturnType<typeof import("pdf-lib").PDFDocument.create>>,
    settings: OrganizePdfSettings
  ): void {
    if (!settings.preserveMetadata) return
    try {
      const src = sourceDoc as never as { getTitle?: () => string; getAuthor?: () => string; getSubject?: () => string; getKeywords?: () => string }
      const dst = newDoc as never as { setTitle?: (t: string) => void; setAuthor?: (a: string) => void; setSubject?: (s: string) => void; setKeywords?: (k: string[]) => void }
      const title = src.getTitle?.()
      if (title) dst.setTitle?.(title)
      const author = src.getAuthor?.()
      if (author) dst.setAuthor?.(author)
      const subject = src.getSubject?.()
      if (subject) dst.setSubject?.(subject)
      const keywords = src.getKeywords?.()
      if (keywords) dst.setKeywords?.(keywords.split(",").map((k: string) => k.trim()))
    } catch {
      // Metadata copy not critical
    }
  }
}

// --- Engine Factory ---

let engineInstance: PdfDocumentEngine | null = null

export function createPdfDocumentEngine(): PdfDocumentEngine {
  return new ClientPdfDocumentEngine()
}

export function getPdfDocumentEngine(): PdfDocumentEngine {
  if (!engineInstance) {
    engineInstance = new ClientPdfDocumentEngine()
  }
  return engineInstance
}
