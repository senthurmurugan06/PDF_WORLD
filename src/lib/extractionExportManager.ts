// ============================================================
// Extract Pages - Export Manager
// ============================================================
//
// Interface: ExtractionExportManager
// Implementation: ClientExtractionExportManager (JSZip)
//
// Handles file downloads (individual or ZIP).
// ============================================================

import type { ExtractionOutputFile, ExtractionDownloadFormat } from "@/types/extractPages"

// --- Interface ---

export interface ExtractionExportManager {
  /** Export files based on format */
  exportFiles(
    files: readonly ExtractionOutputFile[],
    format: ExtractionDownloadFormat,
    onProgress?: (progress: number) => void
  ): Promise<void>

  /** Download a single file */
  downloadFile(file: ExtractionOutputFile): void

  /** Release resources */
  dispose(): void
}

// --- Client Implementation ---

export class ClientExtractionExportManager implements ExtractionExportManager {
  async exportFiles(
    files: readonly ExtractionOutputFile[],
    format: ExtractionDownloadFormat,
    onProgress?: (progress: number) => void
  ): Promise<void> {
    if (format === "zip" && files.length > 1) {
      await this.exportAsZip(files, onProgress)
    } else {
      await this.exportIndividually(files, onProgress)
    }
  }

  private async exportAsZip(
    files: readonly ExtractionOutputFile[],
    onProgress?: (progress: number) => void
  ): Promise<void> {
    const { default: JSZip } = await import("jszip")
    const zip = new JSZip()

    for (let i = 0; i < files.length; i++) {
      const file = files[i]
      if (file.blob) {
        zip.file(file.name, file.blob)
      }
      onProgress?.(((i + 1) / files.length) * 50)
    }

    const zipBlob = await zip.generateAsync(
      { type: "blob" },
      (metadata) => {
        onProgress?.(50 + metadata.percent * 0.5)
      }
    )

    const url = URL.createObjectURL(zipBlob)
    const a = document.createElement("a")
    a.href = url
    a.download = "extracted_pages.zip"
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  private async exportIndividually(
    files: readonly ExtractionOutputFile[],
    onProgress?: (progress: number) => void
  ): Promise<void> {
    for (let i = 0; i < files.length; i++) {
      const file = files[i]
      if (file.blob) {
        const url = URL.createObjectURL(file.blob)
        const a = document.createElement("a")
        a.href = url
        a.download = file.name
        document.body.appendChild(a)
        a.click()
        document.body.removeChild(a)
        URL.revokeObjectURL(url)
      }
      onProgress?.(((i + 1) / files.length) * 100)
      if (i < files.length - 1) {
        await new Promise((resolve) => setTimeout(resolve, 300))
      }
    }
  }

  downloadFile(file: ExtractionOutputFile): void {
    if (!file.blob) return
    const url = URL.createObjectURL(file.blob)
    const a = document.createElement("a")
    a.href = url
    a.download = file.name
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  dispose(): void {
    // Nothing to clean up
  }
}

// --- Factory ---

export function createExtractionExportManager(): ExtractionExportManager {
  return new ClientExtractionExportManager()
}
