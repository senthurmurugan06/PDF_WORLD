// ============================================================
// Export Manager - Pluggable Abstraction
// ============================================================
//
// Interface: ExportManager
// Implementation: ClientExportManager (client-side via JSZip)
//
// Future replacements: Cloud storage, server-side export, etc.
// ============================================================

import type {
  OutputFile,
} from "@/types/splitPdf"

// --- Engine Interface ---

export interface ExportManager {
  /** Export files individually */
  exportIndividual(
    files: readonly OutputFile[],
    onProgress?: (progress: number) => void
  ): Promise<void>

  /** Export files as ZIP */
  exportZip(
    files: readonly OutputFile[],
    zipName?: string,
    onProgress?: (progress: number) => void
  ): Promise<Blob>

  /** Download a single file */
  downloadFile(file: OutputFile): void

  /** Download multiple files */
  downloadFiles(
    files: readonly OutputFile[],
    onProgress?: (progress: number) => void
  ): Promise<void>

  /** Release resources */
  dispose(): void
}

// --- Client Implementation ---

export class ClientExportManager implements ExportManager {
  async exportIndividual(
    files: readonly OutputFile[],
    onProgress?: (progress: number) => void
  ): Promise<void> {
    for (let i = 0; i < files.length; i++) {
      const file = files[i]
      if (file.blob) {
        this.downloadFile(file)
        onProgress?.(((i + 1) / files.length) * 100)
        // Small delay between downloads to prevent browser blocking
        if (i < files.length - 1) {
          await new Promise((resolve) => setTimeout(resolve, 300))
        }
      }
    }
  }

  async exportZip(
    files: readonly OutputFile[],
    _zipName?: string,
    onProgress?: (progress: number) => void
  ): Promise<Blob> {
    const JSZip = (await import("jszip")).default
    const zip = new JSZip()

    for (let i = 0; i < files.length; i++) {
      const file = files[i]
      if (file.blob) {
        zip.file(file.name, file.blob)
        onProgress?.(((i + 1) / files.length) * 100)
      }
    }

    return zip.generateAsync({
      type: "blob",
      compression: "DEFLATE",
      compressionOptions: { level: 6 },
    })
  }

  downloadFile(file: OutputFile): void {
    if (!file.url && !file.blob) return

    const url = file.url || URL.createObjectURL(file.blob!)
    const a = document.createElement("a")
    a.href = url
    a.download = file.name
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)

    if (!file.url) {
      URL.revokeObjectURL(url)
    }
  }

  async downloadFiles(
    files: readonly OutputFile[],
    onProgress?: (progress: number) => void
  ): Promise<void> {
    for (let i = 0; i < files.length; i++) {
      this.downloadFile(files[i])
      onProgress?.(((i + 1) / files.length) * 100)
      if (i < files.length - 1) {
        await new Promise((resolve) => setTimeout(resolve, 300))
      }
    }
  }

  dispose(): void {
    // Nothing to clean up
  }
}

// --- Engine Factory ---

export function createExportManager(): ExportManager {
  return new ClientExportManager()
}
