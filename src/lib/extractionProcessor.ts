// ============================================================
// Extract Pages - Extraction Processor
// ============================================================
//
// Interface: ExtractionProcessor
// Implementation: PdfLibExtractionProcessor (pdf-lib)
//
// Handles page extraction, grouping, output generation.
// ============================================================

import type {
  ExtractionPagesSettings,
  ExtractionOutputFile,
  ExtractionGroup,
} from "@/types/extractPages"

// --- Interface ---

export interface ExtractionProcessor {
  /** Extract selected pages as single PDF */
  extractAsSingle(
    file: File,
    pageIndices: readonly number[],
    settings: ExtractionPagesSettings,
    password?: string
  ): Promise<ExtractionOutputFile>

  /** Extract pages as separate PDFs (one per page) */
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

  /** Get estimated output size */
  estimateOutputSize(
    file: File,
    pageIndices: readonly number[],
    password?: string
  ): Promise<number>

  /** Release resources */
  dispose(): void
}

// --- Filename Generator ---

function generateExtractionFilename(
  originalName: string,
  index: number,
  _total: number,
  settings: ExtractionPagesSettings,
  groupLabel?: string
): string {
  const baseName = originalName.replace(/\.pdf$/i, "")

  switch (settings.namingPattern) {
    case "sequential":
      return `${baseName}_extracted_${index + 1}.pdf`
    case "numbered":
      return `${index + 1}.pdf`
    case "custom": {
      const prefix = settings.customPrefix || baseName
      const suffix = settings.customSuffix || ""
      return `${prefix}_${index + 1}${suffix}.pdf`
    }
    case "grouped":
      return `${groupLabel || `group_${index + 1}`}.pdf`
    case "original":
    default:
      return index === 0 ? originalName : `${baseName}_extracted_${index + 1}.pdf`
  }
}

// --- Client Implementation ---

export class PdfLibExtractionProcessor implements ExtractionProcessor {
  private _disposed = false

  async extractAsSingle(
    file: File,
    pageIndices: readonly number[],
    settings: ExtractionPagesSettings,
    _password?: string
  ): Promise<ExtractionOutputFile> {
    const { PDFDocument } = await import("pdf-lib")
    const arrayBuffer = await file.arrayBuffer()
    const sourceDoc = await PDFDocument.load(arrayBuffer, {
      ignoreEncryption: true,
    })

    const newDoc = await PDFDocument.create()
    const validIndices = pageIndices.filter(
      (idx) => idx >= 0 && idx < sourceDoc.getPageCount()
    )

    if (validIndices.length > 0) {
      const copiedPages = await newDoc.copyPages(sourceDoc, validIndices)
      for (const page of copiedPages) {
        if (this._disposed) break
        newDoc.addPage(page)
      }
    }

    this.copyMetadata(sourceDoc, newDoc, settings)

    const pdfBytes = await newDoc.save()
    const pdfArray = pdfBytes instanceof Uint8Array ? pdfBytes : new Uint8Array(pdfBytes as any)
    const blob = new Blob([pdfArray], { type: "application/pdf" })
    const filename = generateExtractionFilename(file.name, 0, 1, settings)

    return {
      id: `extract_${Date.now()}`,
      name: filename,
      pageIndices: validIndices,
      groupId: null,
      estimatedSize: blob.size,
      blob,
      url: URL.createObjectURL(blob),
    }
  }

  async extractSeparatePerPage(
    file: File,
    pageIndices: readonly number[],
    settings: ExtractionPagesSettings,
    _password?: string
  ): Promise<readonly ExtractionOutputFile[]> {
    const { PDFDocument } = await import("pdf-lib")
    const arrayBuffer = await file.arrayBuffer()
    const sourceDoc = await PDFDocument.load(arrayBuffer, {
      ignoreEncryption: true,
    })

    const outputs: ExtractionOutputFile[] = []
    const validIndices = pageIndices.filter(
      (idx) => idx >= 0 && idx < sourceDoc.getPageCount()
    )

    for (let i = 0; i < validIndices.length; i++) {
      if (this._disposed) break
      const pageIndex = validIndices[i]
      const newDoc = await PDFDocument.create()
      const copiedPages = await newDoc.copyPages(sourceDoc, [pageIndex])
      if (copiedPages.length > 0) {
        newDoc.addPage(copiedPages[0])
      }

      this.copyMetadata(sourceDoc, newDoc, settings)

      const pdfBytes = await newDoc.save()
      const pdfArray = pdfBytes instanceof Uint8Array ? pdfBytes : new Uint8Array(pdfBytes as any)
      const blob = new Blob([pdfArray], { type: "application/pdf" })
      const filename = generateExtractionFilename(file.name, i, validIndices.length, settings)

      outputs.push({
        id: `extract_${Date.now()}_${i}`,
        name: filename,
        pageIndices: [pageIndex],
        groupId: null,
        estimatedSize: blob.size,
        blob,
        url: URL.createObjectURL(blob),
      })
    }

    return outputs
  }

  async extractSeparatePerGroup(
    file: File,
    groups: readonly ExtractionGroup[],
    settings: ExtractionPagesSettings,
    _password?: string
  ): Promise<readonly ExtractionOutputFile[]> {
    const { PDFDocument } = await import("pdf-lib")
    const arrayBuffer = await file.arrayBuffer()
    const sourceDoc = await PDFDocument.load(arrayBuffer, {
      ignoreEncryption: true,
    })

    const outputs: ExtractionOutputFile[] = []

    for (let i = 0; i < groups.length; i++) {
      if (this._disposed) break
      const group = groups[i]
      const newDoc = await PDFDocument.create()

      const validIndices = group.pageIndices.filter(
        (idx) => idx >= 0 && idx < sourceDoc.getPageCount()
      )

      if (validIndices.length > 0) {
        const copiedPages = await newDoc.copyPages(sourceDoc, validIndices)
        for (const page of copiedPages) {
          newDoc.addPage(page)
        }
      }

      this.copyMetadata(sourceDoc, newDoc, settings)

      const pdfBytes = await newDoc.save()
      const pdfArray = pdfBytes instanceof Uint8Array ? pdfBytes : new Uint8Array(pdfBytes as any)
      const blob = new Blob([pdfArray], { type: "application/pdf" })
      const filename = generateExtractionFilename(file.name, i, groups.length, settings, group.name)

      outputs.push({
        id: `extract_${Date.now()}_${i}`,
        name: filename,
        pageIndices: validIndices,
        groupId: group.id,
        estimatedSize: blob.size,
        blob,
        url: URL.createObjectURL(blob),
      })
    }

    return outputs
  }

  async extractSeparatePerRange(
    file: File,
    ranges: readonly { start: number; end: number; label: string }[],
    settings: ExtractionPagesSettings,
    _password?: string
  ): Promise<readonly ExtractionOutputFile[]> {
    const { PDFDocument } = await import("pdf-lib")
    const arrayBuffer = await file.arrayBuffer()
    const sourceDoc = await PDFDocument.load(arrayBuffer, {
      ignoreEncryption: true,
    })

    const outputs: ExtractionOutputFile[] = []

    for (let i = 0; i < ranges.length; i++) {
      if (this._disposed) break
      const range = ranges[i]
      const newDoc = await PDFDocument.create()

      const pageIndices = Array.from(
        { length: range.end - range.start + 1 },
        (_, j) => range.start + j - 1
      ).filter((idx) => idx >= 0 && idx < sourceDoc.getPageCount())

      if (pageIndices.length > 0) {
        const copiedPages = await newDoc.copyPages(sourceDoc, pageIndices)
        for (const page of copiedPages) {
          newDoc.addPage(page)
        }
      }

      this.copyMetadata(sourceDoc, newDoc, settings)

      const pdfBytes = await newDoc.save()
      const pdfArray = pdfBytes instanceof Uint8Array ? pdfBytes : new Uint8Array(pdfBytes as any)
      const blob = new Blob([pdfArray], { type: "application/pdf" })
      const filename = generateExtractionFilename(file.name, i, ranges.length, settings, range.label)

      outputs.push({
        id: `extract_${Date.now()}_${i}`,
        name: filename,
        pageIndices,
        groupId: null,
        estimatedSize: blob.size,
        blob,
        url: URL.createObjectURL(blob),
      })
    }

    return outputs
  }

  async estimateOutputSize(
    file: File,
    pageIndices: readonly number[],
    _password?: string
  ): Promise<number> {
    const { PDFDocument } = await import("pdf-lib")
    const arrayBuffer = await file.arrayBuffer()
    const sourceDoc = await PDFDocument.load(arrayBuffer, {
      ignoreEncryption: true,
    })

    const totalPages = sourceDoc.getPageCount()
    if (totalPages === 0) return 0
    const avgPageSize = arrayBuffer.byteLength / totalPages
    return Math.round(pageIndices.length * avgPageSize * 0.95)
  }

  private copyMetadata(
    sourceDoc: any,
    newDoc: any,
    settings: ExtractionPagesSettings
  ): void {
    if (!settings.preserveMetadata) return
    try {
      const title = sourceDoc.getTitle()
      if (title) newDoc.setTitle(title)
      const author = sourceDoc.getAuthor()
      if (author) newDoc.setAuthor(author)
      const subject = sourceDoc.getSubject()
      if (subject) newDoc.setSubject(subject)
      const keywords = sourceDoc.getKeywords()
      if (keywords) newDoc.setKeywords(keywords)
    } catch {
      // Metadata copy not critical
    }
  }

  dispose(): void {
    this._disposed = true
  }
}

// --- Factory ---

export function createExtractionProcessor(): ExtractionProcessor {
  return new PdfLibExtractionProcessor()
}
