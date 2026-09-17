// ============================================================
// PDF to Image - Image Exporter (utility)
// ============================================================

import type { ConvertedImage } from "@/types/pdfToImage"
import { downloadBlob, downloadAsZip } from "./imageUtils"

export function downloadImage(image: ConvertedImage): void {
  downloadBlob(image.blob, image.filename)
}

export async function downloadAllImages(images: readonly ConvertedImage[]): Promise<void> {
  if (images.length === 1) {
    downloadBlob(images[0].blob, images[0].filename)
  } else {
    await downloadAsZip(images, "converted_images.zip")
  }
}

export function openImageInNewTab(image: ConvertedImage): void {
  const url = URL.createObjectURL(image.blob)
  window.open(url, "_blank")
}
