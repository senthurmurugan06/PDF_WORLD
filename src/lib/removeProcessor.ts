// ============================================================
// Remove Pages - Remove Processor
// ============================================================
//
// Interface: RemoveProcessor
// Implementation: PdfLibRemoveProcessor (pdf-lib)
//
// Handles page removal, rotation, reordering, duplication.
// ============================================================

import type {
  RemovePagesSettings,
  RemoveOutputFile,
  PageState,
} from "@/types/removePages"

// --- Interface ---

export interface RemoveProcessor {
  /** Remove pages from a PDF */
  removePages(
    file: File,
    pageStates: readonly PageState[],
    settings: RemovePagesSettings,
    password?: string
  ): Promise<RemoveOutputFile>

  /** Get estimated output size */
  estimateOutputSize(
    file: File,
    pageStates: readonly PageState[],
    password?: string
  ): Promise<number>

  /** Release resources */
  dispose(): void
}

// --- Filename Generator ---

function generateRemoveFilename(
  originalName: string,
  index: number,
  settings: RemovePagesSettings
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
      return `${prefix}${suffix}.pdf`
    }
    case "original":
    default:
      return originalName
  }
}

// --- Client Implementation ---

export class PdfLibRemoveProcessor implements RemoveProcessor {
  private _disposed = false

  async removePages(
    file: File,
    pageStates: readonly PageState[],
    settings: RemovePagesSettings,
    _password?: string
  ): Promise<RemoveOutputFile> {
    const { PDFDocument } = await import("pdf-lib")
    const arrayBuffer = await file.arrayBuffer()
    const sourceDoc = await PDFDocument.load(arrayBuffer, {
      ignoreEncryption: true,
    })

    const newDoc = await PDFDocument.create()

    // Copy only active (non-removed) pages
    const keptIndices: number[] = []
    for (let i = 0; i < pageStates.length; i++) {
      if (pageStates[i] === "active") {
        keptIndices.push(i)
      }
    }

    if (keptIndices.length > 0) {
      const copiedPages = await newDoc.copyPages(sourceDoc, keptIndices)
      for (const page of copiedPages) {
        if (this._disposed) break
        newDoc.addPage(page)
      }
    }

    // Copy metadata if requested
    if (settings.preserveMetadata) {
      try {
        const srcMeta = sourceDoc.getTitle()
        if (srcMeta) newDoc.setTitle(srcMeta)
        const srcAuthor = sourceDoc.getAuthor()
        if (srcAuthor) newDoc.setAuthor(srcAuthor)
        const srcSubject = sourceDoc.getSubject()
        if (srcSubject) newDoc.setSubject(srcSubject)
        const srcKeywords = sourceDoc.getKeywords()
        if (srcKeywords) newDoc.setKeywords([srcKeywords])
      } catch {
        // Metadata copy not critical
      }
    }

    const pdfBytes = await newDoc.save()
    const pdfArray = pdfBytes instanceof Uint8Array ? pdfBytes : new Uint8Array(pdfBytes as any)
    const blob = new Blob([pdfArray], { type: "application/pdf" })
    const filename = generateRemoveFilename(file.name, 0, settings)

    return {
      id: `remove_${Date.now()}`,
      name: filename,
      pageIndices: keptIndices,
      estimatedSize: blob.size,
      blob,
      url: URL.createObjectURL(blob),
    }
  }

  async estimateOutputSize(
    file: File,
    pageStates: readonly PageState[],
    _password?: string
  ): Promise<number> {
    const { PDFDocument } = await import("pdf-lib")
    const arrayBuffer = await file.arrayBuffer()
    const sourceDoc = await PDFDocument.load(arrayBuffer, {
      ignoreEncryption: true,
    })

    const totalPages = sourceDoc.getPageCount()
    const keptCount = pageStates.filter((s) => s === "active").length

    if (totalPages === 0) return 0
    const avgPageSize = arrayBuffer.byteLength / totalPages
    return Math.round(keptCount * avgPageSize * 0.95) // 5% overhead estimate
  }

  dispose(): void {
    this._disposed = true
  }
}

// --- Factory ---

export function createRemoveProcessor(): RemoveProcessor {
  return new PdfLibRemoveProcessor()
}
