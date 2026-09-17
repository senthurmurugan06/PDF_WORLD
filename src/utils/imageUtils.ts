// ============================================================
// Scan to PDF - Image Utilities
// ============================================================

import type { Point2D, DocumentCorners, EnhancementSettings, ImageFilter } from "@/types/scanToPdf"

let idCounter = 0

export function generateScanId(): string {
  return `scan-${Date.now()}-${++idCounter}`
}

const IMAGE_ACCEPTED_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/bmp",
  "image/tiff",
  "image/heic",
])

export function isScanImageFile(file: File): boolean {
  return (
    IMAGE_ACCEPTED_TYPES.has(file.type) ||
    file.name.match(/\.(jpe?g|png|webp|bmp|tiff?|heic)$/i) !== null
  )
}

export function validateScanImageFiles(files: readonly File[]): {
  valid: File[]
  rejected: Array<{ file: File; reason: string }>
} {
  const valid: File[] = []
  const rejected: Array<{ file: File; reason: string }> = []

  for (const file of files) {
    if (!isScanImageFile(file)) {
      rejected.push({ file, reason: "Unsupported format" })
    } else if (file.size > 50 * 1024 * 1024) {
      rejected.push({ file, reason: "File too large (max 50 MB)" })
    } else {
      valid.push(file)
    }
  }

  return { valid, rejected }
}

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = "anonymous"
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error(`Failed to load image: ${src}`))
    img.src = src
  })
}

export async function getImageDimensions(
  src: string
): Promise<{ width: number; height: number }> {
  const img = await loadImage(src)
  return { width: img.naturalWidth, height: img.naturalHeight }
}

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = () => reject(new Error("Failed to read file"))
    reader.readAsDataURL(file)
  })
}

export function createThumbnail(
  dataUrl: string,
  maxWidth: number = 200,
  maxHeight: number = 200
): Promise<string> {
  return new Promise(async (resolve) => {
    try {
      const img = await loadImage(dataUrl)
      const canvas = document.createElement("canvas")
      const { width, height } = fitDimensions(
        img.naturalWidth,
        img.naturalHeight,
        maxWidth,
        maxHeight
      )
      canvas.width = width
      canvas.height = height
      const ctx = canvas.getContext("2d")
      if (!ctx) {
        resolve(dataUrl)
        return
      }
      ctx.drawImage(img, 0, 0, width, height)
      resolve(canvas.toDataURL("image/jpeg", 0.8))
    } catch {
      resolve(dataUrl)
    }
  })
}

export function fitDimensions(
  origWidth: number,
  origHeight: number,
  maxWidth: number,
  maxHeight: number
): { width: number; height: number } {
  if (origWidth <= maxWidth && origHeight <= maxHeight) {
    return { width: origWidth, height: origHeight }
  }
  const ratio = Math.min(maxWidth / origWidth, maxHeight / origHeight)
  return {
    width: Math.round(origWidth * ratio),
    height: Math.round(origHeight * ratio),
  }
}

// --- Canvas Operations ---

export function createCanvasFromDataUrl(
  dataUrl: string
): Promise<HTMLCanvasElement> {
  return new Promise(async (resolve, reject) => {
    try {
      const img = await loadImage(dataUrl)
      const canvas = document.createElement("canvas")
      canvas.width = img.naturalWidth
      canvas.height = img.naturalHeight
      const ctx = canvas.getContext("2d")
      if (!ctx) {
        reject(new Error("Failed to get canvas context"))
        return
      }
      ctx.drawImage(img, 0, 0)
      resolve(canvas)
    } catch (err) {
      reject(err)
    }
  })
}

export function canvasToDataUrl(
  canvas: HTMLCanvasElement,
  quality: number = 0.92
): string {
  return canvas.toDataURL("image/jpeg", quality)
}

// --- Perspective Transform ---

export function perspectiveTransform(
  sourceCanvas: HTMLCanvasElement,
  corners: DocumentCorners,
  outputWidth: number,
  outputHeight: number
): HTMLCanvasElement {
  const output = document.createElement("canvas")
  output.width = outputWidth
  output.height = outputHeight
  const ctx = output.getContext("2d")
  if (!ctx) return output

  const src = sourceCanvas
  const srcCtx = src.getContext("2d")
  if (!srcCtx) return output

  // Bilinear interpolation for perspective transform
  const srcData = srcCtx.getImageData(0, 0, src.width, src.height)
  const outCtx = ctx
  const outData = outCtx.createImageData(outputWidth, outputHeight)

  const srcPoints: Point2D[] = [
    corners.topLeft,
    corners.topRight,
    corners.bottomRight,
    corners.bottomLeft,
  ]

  const dstPoints: Point2D[] = [
    { x: 0, y: 0 },
    { x: outputWidth - 1, y: 0 },
    { x: outputWidth - 1, y: outputHeight - 1 },
    { x: 0, y: outputHeight - 1 },
  ]

  // Compute homography matrix using DLT
  const H = computeHomography(srcPoints, dstPoints)
  if (!H) {
    // Fallback: simple draw
    ctx.drawImage(src, 0, 0, outputWidth, outputHeight)
    return output
  }

  const invH = invertMatrix3x3(H)
  if (!invH) {
    ctx.drawImage(src, 0, 0, outputWidth, outputHeight)
    return output
  }

  for (let y = 0; y < outputHeight; y++) {
    for (let x = 0; x < outputWidth; x++) {
      const denom = invH[6] * x + invH[7] * y + invH[8]
      if (Math.abs(denom) < 1e-10) continue
      const srcX =
        (invH[0] * x + invH[1] * y + invH[2]) / denom
      const srcY =
        (invH[3] * x + invH[4] * y + invH[5]) / denom

      if (
        srcX < 0 ||
        srcX >= src.width - 1 ||
        srcY < 0 ||
        srcY >= src.height - 1
      )
        continue

      // Bilinear interpolation
      const x0 = Math.floor(srcX)
      const y0 = Math.floor(srcY)
      const x1 = x0 + 1
      const y1 = y0 + 1
      const fx = srcX - x0
      const fy = srcY - y0

      const w00 = (1 - fx) * (1 - fy)
      const w10 = fx * (1 - fy)
      const w01 = (1 - fx) * fy
      const w11 = fx * fy

      const idx = (y * outputWidth + x) * 4
      const s00 = (y0 * src.width + x0) * 4
      const s10 = (y0 * src.width + x1) * 4
      const s01 = (y1 * src.width + x0) * 4
      const s11 = (y1 * src.width + x1) * 4

      outData.data[idx] = Math.min(
        255,
        Math.max(
          0,
          srcData.data[s00] * w00 +
            srcData.data[s10] * w10 +
            srcData.data[s01] * w01 +
            srcData.data[s11] * w11
        )
      )
      outData.data[idx + 1] = Math.min(
        255,
        Math.max(
          0,
          srcData.data[s00 + 1] * w00 +
            srcData.data[s10 + 1] * w10 +
            srcData.data[s01 + 1] * w01 +
            srcData.data[s11 + 1] * w11
        )
      )
      outData.data[idx + 2] = Math.min(
        255,
        Math.max(
          0,
          srcData.data[s00 + 2] * w00 +
            srcData.data[s10 + 2] * w10 +
            srcData.data[s01 + 2] * w01 +
            srcData.data[s11 + 2] * w11
        )
      )
      outData.data[idx + 3] = 255
    }
  }

  outCtx.putImageData(outData, 0, 0)
  return output
}

// --- Homography Computation (DLT) ---

function computeHomography(
  src: readonly Point2D[],
  dst: readonly Point2D[]
): number[] | null {
  if (src.length !== 4 || dst.length !== 4) return null

  // Build the 8x8 system for homography (DLT)
  const A: number[][] = []
  const b: number[] = []

  for (let i = 0; i < 4; i++) {
    const sx = src[i].x
    const sy = src[i].y
    const dx = dst[i].x
    const dy = dst[i].y
    A.push([sx, sy, 1, 0, 0, 0, -dx * sx, -dx * sy])
    b.push(dx)
    A.push([0, 0, 0, sx, sy, 1, -dy * sx, -dy * sy])
    b.push(dy)
  }

  // Solve with Gaussian elimination
  const h = solveLinearSystem(A, b)
  if (!h) return null

  // Return 3x3 homography matrix (h[8] = 1)
  return [h[0], h[1], h[2], h[3], h[4], h[5], h[6], h[7], 1]
}

function solveLinearSystem(
  A: number[][],
  b: number[]
): number[] | null {
  const n = b.length
  const m = A[0].length
  const aug = A.map((row, i) => [...row, b[i]])

  // Forward elimination
  for (let col = 0; col < m; col++) {
    // Partial pivoting
    let maxRow = col
    for (let row = col + 1; row < n; row++) {
      if (Math.abs(aug[row][col]) > Math.abs(aug[maxRow][col])) {
        maxRow = row
      }
    }
    ;[aug[col], aug[maxRow]] = [aug[maxRow], aug[col]]

    if (Math.abs(aug[col][col]) < 1e-10) return null

    // Eliminate below
    for (let row = col + 1; row < n; row++) {
      const factor = aug[row][col] / aug[col][col]
      for (let j = col; j <= m; j++) {
        aug[row][j] -= factor * aug[col][j]
      }
    }
  }

  // Back substitution
  const x = new Array(m).fill(0)
  for (let i = m - 1; i >= 0; i--) {
    let sum = aug[i][m]
    for (let j = i + 1; j < m; j++) {
      sum -= aug[i][j] * x[j]
    }
    x[i] = sum / aug[i][i]
  }

  return x
}

function invertMatrix3x3(m: number[]): number[] | null {
  const [
    a, b, c,
    d, e, f,
    g, h, i,
  ] = m

  const det =
    a * (e * i - f * h) -
    b * (d * i - f * g) +
    c * (d * h - e * g)

  if (Math.abs(det) < 1e-10) return null

  const invDet = 1 / det

  return [
    (e * i - f * h) * invDet,
    (c * h - b * i) * invDet,
    (b * f - c * e) * invDet,
    (f * g - d * i) * invDet,
    (a * i - c * g) * invDet,
    (c * d - a * f) * invDet,
    (d * h - e * g) * invDet,
    (b * g - a * h) * invDet,
    (a * e - b * d) * invDet,
  ]
}

// --- Auto Document Detection (Edge-based) ---

export async function detectDocumentCorners(
  dataUrl: string
): Promise<DocumentCorners | null> {
  try {
    const img = await loadImage(dataUrl)
    const canvas = document.createElement("canvas")
    canvas.width = img.naturalWidth
    canvas.height = img.naturalHeight
    const ctx = canvas.getContext("2d")
    if (!ctx) return null

    ctx.drawImage(img, 0, 0)
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)
    const { data, width, height } = imageData

    // Convert to grayscale
    const gray = new Float32Array(width * height)
    for (let i = 0; i < width * height; i++) {
      const idx = i * 4
      gray[i] = 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2]
    }

    // Simple edge detection using Sobel
    const edges = sobelEdgeDetection(gray, width, height)

    // Find largest contour-like region
    const region = findDocumentRegion(edges, width, height)
    if (!region) return null

    return region
  } catch {
    return null
  }
}

function sobelEdgeDetection(
  gray: Float32Array,
  width: number,
  height: number
): Float32Array {
  const edges = new Float32Array(width * height)

  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const idx = y * width + x
      const gx =
        -gray[(y - 1) * width + (x - 1)] +
        gray[(y - 1) * width + (x + 1)] +
        -2 * gray[y * width + (x - 1)] +
        2 * gray[y * width + (x + 1)] +
        -gray[(y + 1) * width + (x - 1)] +
        gray[(y + 1) * width + (x + 1)]
      const gy =
        -gray[(y - 1) * width + (x - 1)] +
        -2 * gray[(y - 1) * width + x] +
        -gray[(y - 1) * width + (x + 1)] +
        gray[(y + 1) * width + (x - 1)] +
        2 * gray[(y + 1) * width + x] +
        gray[(y + 1) * width + (x + 1)]
      edges[idx] = Math.sqrt(gx * gx + gy * gy)
    }
  }

  return edges
}

function findDocumentRegion(
  edges: Float32Array,
  width: number,
  height: number
): DocumentCorners | null {
  // Find bounding box of strong edges
  const threshold = 50
  let minX = width,
    minY = height,
    maxX = 0,
    maxY = 0
  let count = 0

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (edges[y * width + x] > threshold) {
        minX = Math.min(minX, x)
        minY = Math.min(minY, y)
        maxX = Math.max(maxX, x)
        maxY = Math.max(maxY, y)
        count++
      }
    }
  }

  if (count < (width * height) * 0.01) return null

  // Add small margin
  const margin = 0.02
  const mX = (maxX - minX) * margin
  const mY = (maxY - minY) * margin

  return {
    topLeft: { x: minX + mX, y: minY + mY },
    topRight: { x: maxX - mX, y: minY + mY },
    bottomRight: { x: maxX - mX, y: maxY - mY },
    bottomLeft: { x: minX + mX, y: maxY - mY },
  }
}

// --- Image Enhancement ---

export function enhanceImage(
  canvas: HTMLCanvasElement,
  enhancement: EnhancementSettings
): HTMLCanvasElement {
  const output = document.createElement("canvas")
  output.width = canvas.width
  output.height = canvas.height
  const ctx = output.getContext("2d")
  if (!ctx) return output

  ctx.drawImage(canvas, 0, 0)
  const imageData = ctx.getImageData(0, 0, output.width, output.height)
  const data = imageData.data

  for (let i = 0; i < data.length; i += 4) {
    let r = data[i]
    let g = data[i + 1]
    let b = data[i + 2]

    // Brightness
    if (enhancement.brightness !== 0) {
      const adj = enhancement.brightness * 2.55
      r = clamp(r + adj)
      g = clamp(g + adj)
      b = clamp(b + adj)
    }

    // Contrast
    if (enhancement.contrast !== 0) {
      const factor =
        (259 * (enhancement.contrast * 2.55 + 255)) /
        (255 * (259 - enhancement.contrast * 2.55))
      r = clamp(factor * (r - 128) + 128)
      g = clamp(factor * (g - 128) + 128)
      b = clamp(factor * (b - 128) + 128)
    }

    // Saturation
    if (enhancement.saturation !== 0) {
      const gray = 0.299 * r + 0.587 * g + 0.114 * b
      const s = 1 + enhancement.saturation / 100
      r = clamp(gray + s * (r - gray))
      g = clamp(gray + s * (g - gray))
      b = clamp(gray + s * (b - gray))
    }

    // Apply filter
    const filtered = applyFilter(r, g, b, enhancement.filter)
    r = filtered.r
    g = filtered.g
    b = filtered.b

    data[i] = r
    data[i + 1] = g
    data[i + 2] = b
  }

  ctx.putImageData(imageData, 0, 0)

  // Apply sharpen (convolution)
  if (enhancement.sharpness > 0) {
    return applySharpen(output, enhancement.sharpness / 100)
  }

  return output
}

function applyFilter(
  r: number,
  g: number,
  b: number,
  filter: ImageFilter
): { r: number; g: number; b: number } {
  switch (filter) {
    case "grayscale": {
      const gray = 0.299 * r + 0.587 * g + 0.114 * b
      return { r: gray, g: gray, b: gray }
    }
    case "black-and-white": {
      const gray = 0.299 * r + 0.587 * g + 0.114 * b
      const val = gray > 128 ? 255 : 0
      return { r: val, g: val, b: val }
    }
    case "document-mode": {
      const gray = 0.299 * r + 0.587 * g + 0.114 * b
      const val = clamp(gray * 1.2 + 20)
      return { r: val, g: val, b: val }
    }
    case "photo-mode": {
      return {
        r: clamp(r * 1.1 + 10),
        g: clamp(g * 1.05 + 5),
        b: clamp(b * 1.0),
      }
    }
    case "magic-color": {
      return {
        r: clamp(r * 1.15),
        g: clamp(g * 1.1),
        b: clamp(b * 1.05),
      }
    }
    case "auto-contrast": {
      const min = Math.min(r, g, b)
      const max = Math.max(r, g, b)
      const range = max - min || 1
      const scale = 255 / range
      return {
        r: clamp((r - min) * scale),
        g: clamp((g - min) * scale),
        b: clamp((b - min) * scale),
      }
    }
    default:
      return { r, g, b }
  }
}

function applySharpen(
  canvas: HTMLCanvasElement,
  amount: number
): HTMLCanvasElement {
  const output = document.createElement("canvas")
  output.width = canvas.width
  output.height = canvas.height
  const ctx = output.getContext("2d")
  if (!ctx) return output

  ctx.drawImage(canvas, 0, 0)
  const imageData = ctx.getImageData(0, 0, output.width, output.height)
  const data = imageData.data
  const w = output.width
  const h = output.height

  // Sharpen kernel
  const kernel = [
    0, -amount, 0,
    -amount, 1 + 4 * amount, -amount,
    0, -amount, 0,
  ]

  const copy = new Uint8ClampedArray(data)

  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      for (let c = 0; c < 3; c++) {
        let val = 0
        for (let ky = -1; ky <= 1; ky++) {
          for (let kx = -1; kx <= 1; kx++) {
            const idx = ((y + ky) * w + (x + kx)) * 4 + c
            val += copy[idx] * kernel[(ky + 1) * 3 + (kx + 1)]
          }
        }
        data[(y * w + x) * 4 + c] = clamp(val)
      }
    }
  }

  ctx.putImageData(imageData, 0, 0)
  return output
}

function clamp(val: number): number {
  return Math.max(0, Math.min(255, Math.round(val)))
}

// --- Rotation ---

export function rotateCanvas(
  canvas: HTMLCanvasElement,
  degrees: number
): HTMLCanvasElement {
  const output = document.createElement("canvas")
  const rad = (degrees * Math.PI) / 180

  if (degrees === 90 || degrees === -90 || degrees === 270 || degrees === -270) {
    output.width = canvas.height
    output.height = canvas.width
  } else {
    output.width = canvas.width
    output.height = canvas.height
  }

  const ctx = output.getContext("2d")
  if (!ctx) return output

  ctx.translate(output.width / 2, output.height / 2)
  ctx.rotate(rad)
  ctx.drawImage(canvas, -canvas.width / 2, -canvas.height / 2)

  return output
}

// --- Flip ---

export function flipCanvas(
  canvas: HTMLCanvasElement,
  horizontal: boolean
): HTMLCanvasElement {
  const output = document.createElement("canvas")
  output.width = canvas.width
  output.height = canvas.height
  const ctx = output.getContext("2d")
  if (!ctx) return output

  if (horizontal) {
    ctx.translate(canvas.width, 0)
    ctx.scale(-1, 1)
  } else {
    ctx.translate(0, canvas.height)
    ctx.scale(1, -1)
  }

  ctx.drawImage(canvas, 0, 0)
  return output
}

// --- Auto Crop ---

export function autoCropCanvas(
  canvas: HTMLCanvasElement,
  threshold: number = 30
): HTMLCanvasElement {
  const ctx = canvas.getContext("2d")
  if (!ctx) return canvas

  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)
  const { data, width, height } = imageData

  // Convert to grayscale and find content bounds
  let minX = width,
    minY = height,
    maxX = 0,
    maxY = 0

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4
      const gray = 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2]
      if (gray < 255 - threshold) {
        minX = Math.min(minX, x)
        minY = Math.min(minY, y)
        maxX = Math.max(maxX, x)
        maxY = Math.max(maxY, y)
      }
    }
  }

  if (maxX <= minX || maxY <= minY) return canvas

  const cropW = maxX - minX + 1
  const cropH = maxY - minY + 1

  const output = document.createElement("canvas")
  output.width = cropW
  output.height = cropH
  const outCtx = output.getContext("2d")
  if (!outCtx) return canvas

  outCtx.drawImage(canvas, minX, minY, cropW, cropH, 0, 0, cropW, cropH)
  return output
}

// --- Estimate File Size ---

export function estimateJpegSize(
  canvas: HTMLCanvasElement,
  quality: number = 0.8
): number {
  const dataUrl = canvas.toDataURL("image/jpeg", quality)
  // Base64 overhead is ~33%
  return Math.round((dataUrl.length * 3) / 4)
}
