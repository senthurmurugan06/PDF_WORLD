// ============================================================
// Scan to PDF - Image Processing Engine
// ============================================================
//
// Interface: ImageProcessingEngine
// Implementation: ClientImageProcessingEngine
//
// Handles perspective correction, cropping, rotation,
// enhancement, filtering, and compression of scanned images.
// All operations use Canvas API — no OpenCV dependency.
// ============================================================

import type {
  DocumentCorners,
  EnhancementSettings,
  ImageFilter,
} from "@/types/scanToPdf"
import {
  createCanvasFromDataUrl,
  canvasToDataUrl,
  perspectiveTransform,
  enhanceImage,
  rotateCanvas,
  flipCanvas,
  autoCropCanvas,
  loadImage,
  fitDimensions,
} from "@/utils/imageUtils"

// --- Engine Interface ---

export interface ImageProcessingEngine {
  /** Apply perspective correction using document corners */
  perspectiveCorrect(
    dataUrl: string,
    corners: DocumentCorners,
    outputWidth: number,
    outputHeight: number
  ): Promise<string>

  /** Auto-crop whitespace borders */
  autoCrop(dataUrl: string): Promise<string>

  /** Rotate image by degrees */
  rotate(dataUrl: string, degrees: number): Promise<string>

  /** Flip image horizontally or vertically */
  flip(dataUrl: string, horizontal: boolean): Promise<string>

  /** Apply enhancement settings (brightness, contrast, saturation, filters) */
  enhance(dataUrl: string, settings: EnhancementSettings): Promise<string>

  /** Apply a specific filter */
  applyFilter(dataUrl: string, filter: ImageFilter): Promise<string>

  /** Resize image to fit within bounds */
  resize(
    dataUrl: string,
    maxWidth: number,
    maxHeight: number
  ): Promise<string>

  /** Compress image to target quality */
  compress(
    dataUrl: string,
    quality: number,
    format?: "image/jpeg" | "image/png" | "image/webp"
  ): Promise<string>

  /** Remove background (simple threshold-based) */
  removeBackground(dataUrl: string): Promise<string>

  /** Remove shadow (local contrast normalization) */
  removeShadow(dataUrl: string): Promise<string>

  /** Batch process multiple images */
  batchProcess(
    images: readonly string[],
    settings: EnhancementSettings
  ): Promise<readonly string[]>

  /** Cancel any in-progress operation */
  cancel(): void

  /** Release resources */
  dispose(): void
}

// --- Client Implementation ---

export class ClientImageProcessingEngine implements ImageProcessingEngine {
  private _abortController: AbortController | null = null

  async perspectiveCorrect(
    dataUrl: string,
    corners: DocumentCorners,
    outputWidth: number,
    outputHeight: number
  ): Promise<string> {
    const canvas = await createCanvasFromDataUrl(dataUrl)
    const result = perspectiveTransform(canvas, corners, outputWidth, outputHeight)
    return canvasToDataUrl(result, 0.95)
  }

  async autoCrop(dataUrl: string): Promise<string> {
    const canvas = await createCanvasFromDataUrl(dataUrl)
    const result = autoCropCanvas(canvas)
    return canvasToDataUrl(result, 0.95)
  }

  async rotate(dataUrl: string, degrees: number): Promise<string> {
    const canvas = await createCanvasFromDataUrl(dataUrl)
    const result = rotateCanvas(canvas, degrees)
    return canvasToDataUrl(result, 0.95)
  }

  async flip(dataUrl: string, horizontal: boolean): Promise<string> {
    const canvas = await createCanvasFromDataUrl(dataUrl)
    const result = flipCanvas(canvas, horizontal)
    return canvasToDataUrl(result, 0.95)
  }

  async enhance(
    dataUrl: string,
    settings: EnhancementSettings
  ): Promise<string> {
    const canvas = await createCanvasFromDataUrl(dataUrl)
    const result = enhanceImage(canvas, settings)
    return canvasToDataUrl(result, 0.95)
  }

  async applyFilter(dataUrl: string, filter: ImageFilter): Promise<string> {
    if (filter === "none") return dataUrl
    const canvas = await createCanvasFromDataUrl(dataUrl)
    const result = enhanceImage(canvas, {
      brightness: 0,
      contrast: 0,
      saturation: 0,
      sharpness: 0,
      denoise: 0,
      filter,
    })
    return canvasToDataUrl(result, 0.95)
  }

  async resize(
    dataUrl: string,
    maxWidth: number,
    maxHeight: number
  ): Promise<string> {
    const img = await loadImage(dataUrl)
    const { width, height } = fitDimensions(
      img.naturalWidth,
      img.naturalHeight,
      maxWidth,
      maxHeight
    )

    const canvas = document.createElement("canvas")
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext("2d")
    if (!ctx) return dataUrl

    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = "high"
    ctx.drawImage(img, 0, 0, width, height)
    return canvasToDataUrl(canvas, 0.95)
  }

  async compress(
    dataUrl: string,
    quality: number,
    format: "image/jpeg" | "image/png" | "image/webp" = "image/jpeg"
  ): Promise<string> {
    const canvas = await createCanvasFromDataUrl(dataUrl)
    return canvas.toDataURL(format, quality)
  }

  async removeBackground(dataUrl: string): Promise<string> {
    const canvas = await createCanvasFromDataUrl(dataUrl)
    const ctx = canvas.getContext("2d")
    if (!ctx) return dataUrl

    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)
    const data = imageData.data

    // Calculate Otsu's threshold
    const histogram = new Array(256).fill(0)
    for (let i = 0; i < data.length; i += 4) {
      const gray = Math.round(
        0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]
      )
      histogram[gray]++
    }

    const totalPixels = data.length / 4
    let sum = 0
    for (let i = 0; i < 256; i++) sum += i * histogram[i]

    let sumB = 0
    let wB = 0
    let maxVariance = 0
    let threshold = 128

    for (let i = 0; i < 256; i++) {
      wB += histogram[i]
      if (wB === 0) continue
      const wF = totalPixels - wB
      if (wF === 0) break

      sumB += i * histogram[i]
      const mB = sumB / wB
      const mF = (sum - sumB) / wF
      const variance = wB * wF * (mB - mF) * (mB - mF)

      if (variance > maxVariance) {
        maxVariance = variance
        threshold = i
      }
    }

    // Apply threshold
    for (let i = 0; i < data.length; i += 4) {
      const gray = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]
      const val = gray > threshold ? 255 : 0
      data[i] = val
      data[i + 1] = val
      data[i + 2] = val
    }

    ctx.putImageData(imageData, 0, 0)
    return canvasToDataUrl(canvas, 0.95)
  }

  async removeShadow(dataUrl: string): Promise<string> {
    const canvas = await createCanvasFromDataUrl(dataUrl)
    const ctx = canvas.getContext("2d")
    if (!ctx) return dataUrl

    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)
    const data = imageData.data
    const w = canvas.width
    const h = canvas.height

    // Local average for shadow removal
    const blockSize = 31
    const halfBlock = Math.floor(blockSize / 2)

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        let sum = 0
        let count = 0

        const yStart = Math.max(0, y - halfBlock)
        const yEnd = Math.min(h - 1, y + halfBlock)
        const xStart = Math.max(0, x - halfBlock)
        const xEnd = Math.min(w - 1, x + halfBlock)

        for (let dy = yStart; dy <= yEnd; dy++) {
          for (let dx = xStart; dx <= xEnd; dx++) {
            const idx = (dy * w + dx) * 4
            sum += 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2]
            count++
          }
        }

        const localAvg = sum / count
        const idx = (y * w + x) * 4
        const pixel = 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2]
        const normalized = Math.max(0, Math.min(255, pixel * (128 / localAvg)))

        data[idx] = normalized
        data[idx + 1] = normalized
        data[idx + 2] = normalized
      }
    }

    ctx.putImageData(imageData, 0, 0)
    return canvasToDataUrl(canvas, 0.95)
  }

  async batchProcess(
    images: readonly string[],
    settings: EnhancementSettings
  ): Promise<readonly string[]> {
    const results: string[] = []
    for (const img of images) {
      if (this._abortController?.signal.aborted) break
      results.push(await this.enhance(img, settings))
    }
    return results
  }

  cancel(): void {
    if (this._abortController) {
      this._abortController.abort()
      this._abortController = null
    }
  }

  dispose(): void {
    this.cancel()
  }
}
