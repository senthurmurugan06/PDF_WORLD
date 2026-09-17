// ============================================================
// Image Handler
// Processes and embeds images into PDF documents
// ============================================================

import { PDFDocument, PDFImage } from "pdf-lib"

let _imgContextIdCounter = 0
const _imgContextIds = new WeakMap<object, number>()

function _getImgContextId(ctx: object): number {
  let id = _imgContextIds.get(ctx)
  if (id === undefined) {
    id = ++_imgContextIdCounter
    _imgContextIds.set(ctx, id)
  }
  return id
}

export interface ImageData {
  readonly data: Uint8Array
  readonly format: "png" | "jpg" | "gif" | "bmp" | "tiff" | "webp"
  readonly width: number
  readonly height: number
}

export interface ImageOptions {
  readonly maxWidth?: number
  readonly maxHeight?: number
  readonly maintainAspectRatio?: boolean
  readonly quality?: "low" | "medium" | "high"
}

export class ImageHandler {
  private readonly imageCache: Map<string, PDFImage> = new Map()

  /**
   * Detect image format from data
   */
  detectFormat(data: Uint8Array): "png" | "jpg" | "gif" | "bmp" | "tiff" | "webp" {
    if (data.length < 4) {
      return "jpg"
    }

    // PNG signature
    if (
      data[0] === 0x89 &&
      data[1] === 0x50 &&
      data[2] === 0x4e &&
      data[3] === 0x47
    ) {
      return "png"
    }

    // JPEG signature
    if (data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff) {
      return "jpg"
    }

    // GIF signature
    if (
      data[0] === 0x47 &&
      data[1] === 0x49 &&
      data[2] === 0x46 &&
      data[3] === 0x38
    ) {
      return "gif"
    }

    // BMP signature
    if (data[0] === 0x42 && data[1] === 0x4d) {
      return "bmp"
    }

    // TIFF signature
    if (
      (data[0] === 0x49 && data[1] === 0x49) ||
      (data[0] === 0x4d && data[1] === 0x4d)
    ) {
      return "tiff"
    }

    // WebP signature
    if (
      data[0] === 0x52 &&
      data[1] === 0x49 &&
      data[2] === 0x46 &&
      data[3] === 0x46
    ) {
      return "webp"
    }

    return "jpg"
  }

  /**
   * Get image dimensions from data
   */
  getImageDimensions(data: Uint8Array, format: string): { width: number; height: number } {
    if (format === "png") {
      return this.getPngDimensions(data)
    }
    if (format === "jpg" || format === "jpeg") {
      return this.getJpegDimensions(data)
    }
    if (format === "gif") {
      return this.getGifDimensions(data)
    }
    if (format === "bmp") {
      return this.getBmpDimensions(data)
    }

    // Default dimensions for unknown formats
    return { width: 100, height: 100 }
  }

  /**
   * Get PNG dimensions
   */
  private getPngDimensions(data: Uint8Array): { width: number; height: number } {
    if (data.length < 24) {
      return { width: 100, height: 100 }
    }

    // PNG header: signature (8 bytes) + IHDR chunk
    const width = (data[16] << 24) | (data[17] << 16) | (data[18] << 8) | data[19]
    const height = (data[20] << 24) | (data[21] << 16) | (data[22] << 8) | data[23]

    return { width, height }
  }

  /**
   * Get JPEG dimensions
   */
  private getJpegDimensions(data: Uint8Array): { width: number; height: number } {
    let offset = 2

    while (offset < data.length - 1) {
      if (data[offset] !== 0xff) {
        break
      }

      const marker = data[offset + 1]

      // Skip padding bytes
      if (marker === 0xff) {
        offset++
        continue
      }

      // SOF markers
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

      // Skip to next marker
      if (offset + 3 < data.length) {
        const length = (data[offset + 2] << 8) | data[offset + 3]
        offset += 2 + length
      } else {
        break
      }
    }

    return { width: 100, height: 100 }
  }

  /**
   * Get GIF dimensions
   */
  private getGifDimensions(data: Uint8Array): { width: number; height: number } {
    if (data.length < 10) {
      return { width: 100, height: 100 }
    }

    // GIF header: signature (6 bytes) + logical screen descriptor
    const width = data[6] | (data[7] << 8)
    const height = data[8] | (data[9] << 8)

    return { width, height }
  }

  /**
   * Get BMP dimensions
   */
  private getBmpDimensions(data: Uint8Array): { width: number; height: number } {
    if (data.length < 26) {
      return { width: 100, height: 100 }
    }

    // BMP header: signature (2 bytes) + file size (4 bytes) + reserved (4 bytes) + offset (4 bytes)
    // DIB header: size (4 bytes) + width (4 bytes) + height (4 bytes)
    const width = Math.abs(
      (data[18] << 24) | (data[19] << 16) | (data[20] << 8) | data[21]
    )
    const height = Math.abs(
      (data[22] << 24) | (data[23] << 16) | (data[24] << 8) | data[25]
    )

    return { width, height }
  }

  /**
   * Calculate image dimensions for PDF
   */
  calculateImageDimensions(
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

    return { width, height }
  }

  /**
   * Embed image into PDF document
   */
  async embedImage(
    pdfDoc: PDFDocument,
    imageData: Uint8Array,
    options: ImageOptions = {}
  ): Promise<PDFImage | null> {
    const {
      maxWidth: _maxWidth = 400,
      maxHeight: _maxHeight = 400,
      maintainAspectRatio: _maintainAspectRatio = true,
    } = options

    try {
      const format = this.detectFormat(imageData)
      const cacheKey = `${_getImgContextId(pdfDoc.context)}-${format}-${imageData.length}`

      if (this.imageCache.has(cacheKey)) {
        return this.imageCache.get(cacheKey)!
      }

      let image: PDFImage

      if (format === "png") {
        image = await pdfDoc.embedPng(imageData)
      } else if (format === "jpg") {
        image = await pdfDoc.embedJpg(imageData)
      } else {
        // For unsupported formats, try to embed as JPG
        // In a real implementation, you would convert the image first
        return null
      }

      this.imageCache.set(cacheKey, image)
      return image
    } catch {
      return null
    }
  }

  /**
   * Draw image on PDF page
   */
  drawImage(
    page: import("pdf-lib").PDFPage,
    image: PDFImage,
    x: number,
    y: number,
    maxWidth: number,
    maxHeight: number,
    maintainAspectRatio: boolean = true
  ): { drawnWidth: number; drawnHeight: number } {
    const imageWidth = image.width
    const imageHeight = image.height

    const dimensions = this.calculateImageDimensions(
      imageWidth,
      imageHeight,
      maxWidth,
      maxHeight,
      maintainAspectRatio
    )

    page.drawImage(image, {
      x,
      y: y - dimensions.height,
      width: dimensions.width,
      height: dimensions.height,
    })

    return {
      drawnWidth: dimensions.width,
      drawnHeight: dimensions.height,
    }
  }

  /**
   * Process base64 image
   */
  processBase64Image(base64: string): { data: Uint8Array; format: string } | null {
    try {
      const base64Data = base64.split(",")[1]
      if (!base64Data) {
        return null
      }

      const binaryString = atob(base64Data)
      const bytes = new Uint8Array(binaryString.length)
      for (let i = 0; i < binaryString.length; i++) {
        bytes[i] = binaryString.charCodeAt(i)
      }

      const format = base64.includes("image/png")
        ? "png"
        : base64.includes("image/gif")
          ? "gif"
          : base64.includes("image/bmp")
            ? "bmp"
            : "jpg"

      return { data: bytes, format }
    } catch {
      return null
    }
  }

  /**
   * Clear image cache
   */
  clearCache(): void {
    this.imageCache.clear()
  }
}
