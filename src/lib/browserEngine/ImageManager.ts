// ============================================================
// Image Manager
// Image detection, processing, caching, lazy loading
// Supports PNG, JPEG, SVG, GIF (first frame), transparency
// ============================================================

import { PDFDocument, PDFImage } from "pdf-lib"

let _imContextIdCounter = 0
const _imContextIds = new WeakMap<object, number>()

function _getImContextId(ctx: object): number {
  let id = _imContextIds.get(ctx)
  if (id === undefined) {
    id = ++_imContextIdCounter
    _imContextIds.set(ctx, id)
  }
  return id
}

export interface ImageData {
  readonly data: Uint8Array
  readonly format: "png" | "jpg" | "gif" | "bmp" | "tiff" | "webp" | "svg"
  readonly width: number
  readonly height: number
}

export interface ImageOptions {
  readonly maxWidth?: number
  readonly maxHeight?: number
  readonly maintainAspectRatio?: boolean
  readonly quality?: number
  readonly opacity?: number
}

interface ImageCacheEntry {
  readonly image: PDFImage
  readonly width: number
  readonly height: number
}

export class ImageManager {
  private readonly imageCache: Map<string, ImageCacheEntry> = new Map()
  private readonly formatCache: Map<number, string> = new Map()
  private pendingImages: Map<string, () => Promise<PDFImage | null>> = new Map()

  /**
   * Detect image format from binary data
   */
  detectFormat(data: Uint8Array): "png" | "jpg" | "gif" | "bmp" | "tiff" | "webp" | "svg" {
    if (data.length < 4) {
      return "jpg"
    }

    if (data[0] === 0x89 && data[1] === 0x50 && data[2] === 0x4e && data[3] === 0x47) {
      return "png"
    }
    if (data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff) {
      return "jpg"
    }
    if (data[0] === 0x47 && data[1] === 0x49 && data[2] === 0x46 && data[3] === 0x38) {
      return "gif"
    }
    if (data[0] === 0x42 && data[1] === 0x4d) {
      return "bmp"
    }
    if ((data[0] === 0x49 && data[1] === 0x49) || (data[0] === 0x4d && data[1] === 0x4d)) {
      return "tiff"
    }
    if (data[0] === 0x52 && data[1] === 0x49 && data[2] === 0x46 && data[3] === 0x46) {
      return "webp"
    }
    if (data[0] === 0x3c && data[1] === 0x3f && data[2] === 0x78 && data[3] === 0x6d) {
      return "svg"
    }
    if (data[0] === 0x3c && data[1] === 0x73 && data[2] === 0x76 && data[3] === 0x67) {
      return "svg"
    }

    return "jpg"
  }

  /**
   * Get image dimensions from binary data
   */
  getImageDimensions(data: Uint8Array, format: string): { width: number; height: number } {
    if (format === "png") return this.getPngDimensions(data)
    if (format === "jpg" || format === "jpeg") return this.getJpegDimensions(data)
    if (format === "gif") return this.getGifDimensions(data)
    if (format === "bmp") return this.getBmpDimensions(data)
    return { width: 100, height: 100 }
  }

  private getPngDimensions(data: Uint8Array): { width: number; height: number } {
    if (data.length < 24) return { width: 100, height: 100 }
    const width = (data[16] << 24) | (data[17] << 16) | (data[18] << 8) | data[19]
    const height = (data[20] << 24) | (data[21] << 16) | (data[22] << 8) | data[23]
    return { width: Math.abs(width), height: Math.abs(height) }
  }

  private getJpegDimensions(data: Uint8Array): { width: number; height: number } {
    let offset = 2
    while (offset < data.length - 1) {
      if (data[offset] !== 0xff) break
      const marker = data[offset + 1]
      if (marker === 0xff) { offset++; continue }
      if (
        (marker >= 0xc0 && marker <= 0xc3) ||
        (marker >= 0xc5 && marker <= 0xc7) ||
        (marker >= 0xc9 && marker <= 0xcb) ||
        (marker >= 0xcd && marker <= 0xcf)
      ) {
        if (offset + 9 < data.length) {
          const height = (data[offset + 5] << 8) | data[offset + 6]
          const width = (data[offset + 7] << 8) | data[offset + 8]
          return { width, height }
        }
      }
      if (offset + 3 < data.length) {
        const length = (data[offset + 2] << 8) | data[offset + 3]
        offset += 2 + length
      } else {
        break
      }
    }
    return { width: 100, height: 100 }
  }

  private getGifDimensions(data: Uint8Array): { width: number; height: number } {
    if (data.length < 10) return { width: 100, height: 100 }
    return { width: data[6] | (data[7] << 8), height: data[8] | (data[9] << 8) }
  }

  private getBmpDimensions(data: Uint8Array): { width: number; height: number } {
    if (data.length < 26) return { width: 100, height: 100 }
    const width = Math.abs((data[18] << 24) | (data[19] << 16) | (data[20] << 8) | data[21])
    const height = Math.abs((data[22] << 24) | (data[23] << 16) | (data[24] << 8) | data[25])
    return { width, height }
  }

  /**
   * Calculate display dimensions maintaining aspect ratio
   */
  calculateDisplayDimensions(
    imageWidth: number,
    imageHeight: number,
    maxWidth: number,
    maxHeight: number,
    maintainAspectRatio: boolean = true
  ): { width: number; height: number } {
    if (!maintainAspectRatio) {
      return {
        width: Math.min(imageWidth, maxWidth),
        height: Math.min(imageHeight, maxHeight),
      }
    }

    const aspectRatio = imageWidth / imageHeight
    let width = imageWidth
    let height = imageHeight

    if (width > maxWidth) {
      width = maxWidth
      height = width / aspectRatio
    }
    if (height > maxHeight) {
      height = maxHeight
      width = height * aspectRatio
    }

    return { width: Math.round(width), height: Math.round(height) }
  }

  /**
   * Embed image into PDF document
   */
  async embedImage(
    pdfDoc: PDFDocument,
    imageData: Uint8Array,
    options: ImageOptions = {}
  ): Promise<PDFImage | null> {
    const { maxWidth = 400, maxHeight = 400 } = options

    try {
      const format = this.detectFormat(imageData)
      const cacheKey = `${_getImContextId(pdfDoc.context)}-${format}-${imageData.length}-${maxWidth}-${maxHeight}`

      if (this.imageCache.has(cacheKey)) {
        return this.imageCache.get(cacheKey)!.image
      }

      let image: PDFImage
      if (format === "png") {
        image = await pdfDoc.embedPng(imageData)
      } else if (format === "jpg") {
        image = await pdfDoc.embedJpg(imageData)
      } else {
        return null
      }

      this.imageCache.set(cacheKey, {
        image,
        width: image.width,
        height: image.height,
      })

      return image
    } catch {
      return null
    }
  }

  /**
   * Process base64 image string
   */
  processBase64Image(base64: string): { data: Uint8Array; format: string } | null {
    try {
      const base64Data = base64.split(",")[1]
      if (!base64Data) return null

      const binaryString = atob(base64Data)
      const bytes = new Uint8Array(binaryString.length)
      for (let i = 0; i < binaryString.length; i++) {
        bytes[i] = binaryString.charCodeAt(i)
      }

      const format = base64.includes("image/png") ? "png"
        : base64.includes("image/gif") ? "gif"
        : base64.includes("image/bmp") ? "bmp"
        : "jpg"

      return { data: bytes, format }
    } catch {
      return null
    }
  }

  /**
   * Register lazy-loadable image
   */
  registerLazyImage(key: string, loader: () => Promise<PDFImage | null>): void {
    this.pendingImages.set(key, loader)
  }

  /**
   * Load a lazy image
   */
  async loadLazyImage(key: string): Promise<PDFImage | null> {
    const loader = this.pendingImages.get(key)
    if (!loader) return null
    this.pendingImages.delete(key)
    return loader()
  }

  /**
   * Get cached image
   */
  getCachedImage(key: string): ImageCacheEntry | undefined {
    return this.imageCache.get(key)
  }

  /**
   * Clear image cache
   */
  clearCache(): void {
    this.imageCache.clear()
    this.formatCache.clear()
    this.pendingImages.clear()
  }

  /**
   * Get memory usage estimate
   */
  getMemoryEstimate(): number {
    let total = 0
    for (const entry of this.imageCache.values()) {
      total += entry.width * entry.height * 4
    }
    return total
  }
}
