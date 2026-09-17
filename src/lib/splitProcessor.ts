// ============================================================
// Split Processor - Pluggable Abstraction
// ============================================================
//
// Interface: SplitProcessor
// Implementation: PdfLibSplitProcessor (client-side via pdf-lib)
//
// Future replacements: LibreOffice, Ghostscript, etc.
// ============================================================

import type {
  SplitSettings,
  SplitGroup,
  SplitRange,
  OutputFile,
} from "@/types/splitPdf"

// --- Engine Interface ---

export interface SplitProcessor {
  /** Split PDF by range */
  splitByRange(
    file: File,
    ranges: readonly SplitRange[],
    settings: SplitSettings,
    password?: string
  ): Promise<readonly OutputFile[]>

  /** Split PDF every N pages */
  splitByInterval(
    file: File,
    interval: number,
    settings: SplitSettings,
    password?: string
  ): Promise<readonly OutputFile[]>

  /** Split PDF into equal parts */
  splitIntoEqualParts(
    file: File,
    parts: number,
    settings: SplitSettings,
    password?: string
  ): Promise<readonly OutputFile[]>

  /** Extract selected pages */
  extractPages(
    file: File,
    pageIndices: readonly number[],
    settings: SplitSettings,
    password?: string
  ): Promise<readonly OutputFile[]>

  /** Split by groups */
  splitByGroups(
    file: File,
    groups: readonly SplitGroup[],
    settings: SplitSettings,
    password?: string
  ): Promise<readonly OutputFile[]>

  /** Get estimated file sizes */
  estimateSizes(
    file: File,
    groups: readonly SplitGroup[],
    password?: string
  ): Promise<readonly number[]>

  /** Release resources */
  dispose(): void
}

// --- Helper: Generate output filename ---
function generateFilename(
  originalName: string,
  index: number,
  _total: number,
  settings: SplitSettings,
  groupLabel?: string
): string {
  const baseName = originalName.replace(/\.pdf$/i, "")

  switch (settings.namingPattern) {
    case "sequential":
      return `${baseName}_${index + 1}.pdf`
    case "numbered":
      return `${index + 1}.pdf`
    case "custom": {
      const prefix = settings.customPrefix || baseName
      const suffix = settings.customSuffix || ""
      return `${prefix}_${index + 1}${suffix}.pdf`
    }
    case "pages":
      return `${baseName}_pages_${groupLabel || index + 1}.pdf`
    case "original":
    default:
      return index === 0 ? originalName : `${baseName}_${index + 1}.pdf`
  }
}

// --- Client Implementation ---

export class PdfLibSplitProcessor implements SplitProcessor {
  async splitByRange(
    file: File,
    ranges: readonly SplitRange[],
    settings: SplitSettings,
    _password?: string
  ): Promise<readonly OutputFile[]> {
    const { PDFDocument } = await import("pdf-lib")
    const arrayBuffer = await file.arrayBuffer()
    const sourceDoc = await PDFDocument.load(arrayBuffer, {
      ignoreEncryption: true,
    })

    const outputs: OutputFile[] = []

    for (let i = 0; i < ranges.length; i++) {
      const range = ranges[i]
      const newDoc = await PDFDocument.create()

      // Copy pages in range (0-indexed internally, 1-indexed in range)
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

      const pdfBytes = await newDoc.save()
      const pdfArray = pdfBytes instanceof Uint8Array ? pdfBytes : new Uint8Array(pdfBytes as any)
      const blob = new Blob([pdfArray], { type: "application/pdf" })
      const filename = generateFilename(file.name, i, ranges.length, settings, range.label)

      outputs.push({
        id: `output_${Date.now()}_${i}`,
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

  async splitByInterval(
    file: File,
    interval: number,
    settings: SplitSettings,
    _password?: string
  ): Promise<readonly OutputFile[]> {
    const { PDFDocument } = await import("pdf-lib")
    const arrayBuffer = await file.arrayBuffer()
    const sourceDoc = await PDFDocument.load(arrayBuffer, {
      ignoreEncryption: true,
    })

    const totalPages = sourceDoc.getPageCount()
    const ranges: SplitRange[] = []

    for (let start = 0; start < totalPages; start += interval) {
      const end = Math.min(start + interval - 1, totalPages - 1)
      ranges.push({
        start: start + 1,
        end: end + 1,
        label: `${start + 1}-${end + 1}`,
      })
    }

    return this.splitByRange(file, ranges, settings, _password)
  }

  async splitIntoEqualParts(
    file: File,
    parts: number,
    settings: SplitSettings,
    _password?: string
  ): Promise<readonly OutputFile[]> {
    const { PDFDocument } = await import("pdf-lib")
    const arrayBuffer = await file.arrayBuffer()
    const sourceDoc = await PDFDocument.load(arrayBuffer, {
      ignoreEncryption: true,
    })

    const totalPages = sourceDoc.getPageCount()
    const pagesPerPart = Math.ceil(totalPages / parts)
    const ranges: SplitRange[] = []

    for (let i = 0; i < parts; i++) {
      const start = i * pagesPerPart + 1
      const end = Math.min((i + 1) * pagesPerPart, totalPages)
      if (start <= totalPages) {
        ranges.push({
          start,
          end,
          label: `Part ${i + 1}`,
        })
      }
    }

    return this.splitByRange(file, ranges, settings, _password)
  }

  async extractPages(
    file: File,
    pageIndices: readonly number[],
    settings: SplitSettings,
    _password?: string
  ): Promise<readonly OutputFile[]> {
    const { PDFDocument } = await import("pdf-lib")
    const arrayBuffer = await file.arrayBuffer()
    const sourceDoc = await PDFDocument.load(arrayBuffer, {
      ignoreEncryption: true,
    })

    // Filter valid indices
    const validIndices = pageIndices.filter(
      (idx) => idx >= 0 && idx < sourceDoc.getPageCount()
    )

    // Produce one individual PDF per selected page
    const outputs: OutputFile[] = []

    for (let i = 0; i < validIndices.length; i++) {
      const pageIndex = validIndices[i]
      const newDoc = await PDFDocument.create()
      const copiedPages = await newDoc.copyPages(sourceDoc, [pageIndex])
      if (copiedPages.length > 0) {
        newDoc.addPage(copiedPages[0])
      }

      const pdfBytes = await newDoc.save()
      const pdfArray = pdfBytes instanceof Uint8Array ? pdfBytes : new Uint8Array(pdfBytes as any)
      const blob = new Blob([pdfArray], { type: "application/pdf" })
      const filename = generateFilename(file.name, i, validIndices.length, settings)

      outputs.push({
        id: `output_${Date.now()}_${i}`,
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

  async splitByGroups(
    file: File,
    groups: readonly SplitGroup[],
    settings: SplitSettings,
    _password?: string
  ): Promise<readonly OutputFile[]> {
    const { PDFDocument } = await import("pdf-lib")
    const arrayBuffer = await file.arrayBuffer()
    const sourceDoc = await PDFDocument.load(arrayBuffer, {
      ignoreEncryption: true,
    })

    const outputs: OutputFile[] = []

    for (let i = 0; i < groups.length; i++) {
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

      const pdfBytes = await newDoc.save()
      const pdfArray = pdfBytes instanceof Uint8Array ? pdfBytes : new Uint8Array(pdfBytes as any)
      const blob = new Blob([pdfArray], { type: "application/pdf" })
      const filename = generateFilename(file.name, i, groups.length, settings, group.name)

      outputs.push({
        id: `output_${Date.now()}_${i}`,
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

  async estimateSizes(
    file: File,
    groups: readonly SplitGroup[],
    _password?: string
  ): Promise<readonly number[]> {
    // Simplified estimation based on average page size
    const { PDFDocument } = await import("pdf-lib")
    const arrayBuffer = await file.arrayBuffer()
    const sourceDoc = await PDFDocument.load(arrayBuffer, {
      ignoreEncryption: true,
    })

    const totalPages = sourceDoc.getPageCount()
    const totalSize = arrayBuffer.byteLength
    const avgPageSize = totalSize / totalPages

    return groups.map((group) => Math.round(group.pageIndices.length * avgPageSize))
  }

  dispose(): void {
    // Nothing to clean up
  }
}

// --- Engine Factory ---

export function createSplitProcessor(): SplitProcessor {
  return new PdfLibSplitProcessor()
}
