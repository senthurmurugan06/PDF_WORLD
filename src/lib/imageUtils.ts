// ============================================================
// PDF to Image - Image Utilities
// ============================================================

import type { NamingSettings, ImageFormat } from "@/types/pdfToImage"

export function generateFilename(
  naming: NamingSettings,
  pdfName: string,
  pageIndex: number,
  format: ImageFormat,
  totalPages: number
): string {
  const baseName = pdfName.replace(/\.pdf$/i, "")
  const pageNum = pageIndex + naming.startNumber
  const digits = totalPages >= 100 ? 3 : totalPages >= 10 ? 2 : 1
  const padded = String(pageNum).padStart(digits, "0")

  let name: string
  switch (naming.pattern) {
    case "page-N":
      name = `page-${pageNum}`
      break
    case "page-00N":
      name = `page-${padded}`
      break
    case "filename-page-N":
      name = `${baseName}-page-${padded}`
      break
    case "custom":
      name = `${naming.prefix}${padded}${naming.suffix}`
      break
    default:
      name = `${baseName}-page-${padded}`
  }

  const ext = format === "jpeg" ? "jpg" : format
  return `${name}.${ext}`
}

export function canvasToBlob(
  canvas: HTMLCanvasElement,
  format: ImageFormat,
  quality: number
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const mimeType = format === "jpeg" ? "image/jpeg" : format === "png" ? "image/png" : format === "webp" ? "image/webp" : "image/png"
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob)
        else reject(new Error("Failed to convert canvas to blob"))
      },
      mimeType,
      quality / 100
    )
  })
}

export function createDownloadUrl(blob: Blob): string {
  return URL.createObjectURL(blob)
}

export function revokeDownloadUrl(url: string): void {
  URL.revokeObjectURL(url)
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = createDownloadUrl(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  revokeDownloadUrl(url)
}

export function downloadMultipleImages(
  images: readonly { blob: Blob; filename: string }[]
): void {
  for (const img of images) {
    downloadBlob(img.blob, img.filename)
  }
}

export async function downloadAsZip(
  images: readonly { blob: Blob; filename: string }[],
  zipName: string = "images.zip"
): Promise<void> {
  const JSZip = (await import("jszip")).default
  const zip = new JSZip()

  for (const img of images) {
    zip.file(img.filename, img.blob)
  }

  const zipBlob = await zip.generateAsync({ type: "blob" })
  downloadBlob(zipBlob, zipName)
}

export function getFormatExtension(format: ImageFormat): string {
  return format === "jpeg" ? "jpg" : format
}

export function getMimeType(format: ImageFormat): string {
  switch (format) {
    case "jpeg": return "image/jpeg"
    case "png": return "image/png"
    case "webp": return "image/webp"
    case "tiff": return "image/tiff"
    default: return "image/jpeg"
  }
}
