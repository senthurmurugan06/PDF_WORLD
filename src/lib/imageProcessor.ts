// ============================================================
// JPG to PDF - Image Processing Library
// ============================================================

import type { ImageItem, ImageEditorSettings, QualitySettings } from "@/types/jpgToPdf"

const IMAGE_ACCEPTED_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/bmp",
  "image/gif",
  "image/tiff",
  "image/heic",
])

const MAX_DIMENSION = 8192

// --- File Validation ---
export function isImageFile(file: File): boolean {
  return IMAGE_ACCEPTED_TYPES.has(file.type) || file.name.match(/\.(jpe?g|png|webp|bmp|gif|tiff?|heic)$/i) !== null
}

export function validateImageFiles(files: File[]): { valid: File[]; rejected: Array<{ file: File; reason: string }> } {
  const valid: File[] = []
  const rejected: Array<{ file: File; reason: string }> = []

  for (const file of files) {
    if (!isImageFile(file)) {
      rejected.push({ file, reason: "Unsupported format" })
    } else if (file.size > 50 * 1024 * 1024) {
      rejected.push({ file, reason: "File too large (max 50 MB)" })
    } else {
      valid.push(file)
    }
  }

  return { valid, rejected }
}

// --- Generate unique ID ---
let idCounter = 0
export function generateId(): string {
  return `img-${Date.now()}-${++idCounter}`
}

// --- Load image and get dimensions ---
export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = "anonymous"
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error(`Failed to load image: ${src}`))
    img.src = src
  })
}

export async function getImageDimensions(src: string): Promise<{ width: number; height: number }> {
  const img = await loadImage(src)
  return { width: img.naturalWidth, height: img.naturalHeight }
}

// --- Read file as data URL ---
export function readFileAsDataURL(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })
}

// --- Read file as ArrayBuffer ---
export function readFileAsArrayBuffer(file: File): Promise<ArrayBuffer> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as ArrayBuffer)
    reader.onerror = () => reject(reader.error)
    reader.readAsArrayBuffer(file)
  })
}

// --- Create ImageItem from File ---
export async function createImageItem(file: File): Promise<ImageItem> {
  const dataUrl = await readFileAsDataURL(file)
  const { width, height } = await getImageDimensions(dataUrl)

  return {
    id: generateId(),
    file,
    name: file.name,
    dataUrl,
    width,
    height,
    size: file.size,
    type: file.type,
    rotation: 0,
    flipH: false,
    flipV: false,
    editorSettings: {
      brightness: 0,
      contrast: 0,
      saturation: 0,
      grayscale: false,
      sepia: false,
      invert: false,
      blur: 0,
      sharpen: 0,
    },
    uploadedAt: Date.now(),
  }
}

// --- Apply image edits via Canvas ---
function buildFilterString(settings: ImageEditorSettings): string {
  const parts: string[] = []

  if (settings.brightness !== 0) {
    parts.push(`brightness(${1 + settings.brightness / 100})`)
  }
  if (settings.contrast !== 0) {
    parts.push(`contrast(${1 + settings.contrast / 100})`)
  }
  if (settings.saturation !== 0) {
    parts.push(`saturate(${1 + settings.saturation / 100})`)
  }
  if (settings.grayscale) {
    parts.push("grayscale(1)")
  }
  if (settings.sepia) {
    parts.push("sepia(1)")
  }
  if (settings.invert) {
    parts.push("invert(1)")
  }
  if (settings.blur > 0) {
    parts.push(`blur(${settings.blur}px)`)
  }

  return parts.length > 0 ? parts.join(" ") : "none"
}

export interface ProcessedImage {
  readonly dataUrl: string
  readonly width: number
  readonly height: number
}

export async function processImage(image: ImageItem): Promise<ProcessedImage> {
  const img = await loadImage(image.dataUrl)
  const canvas = document.createElement("canvas")
  const ctx = canvas.getContext("2d")

  if (!ctx) {
    throw new Error("Failed to create canvas context")
  }

  let drawW = img.naturalWidth
  let drawH = img.naturalHeight

  // Handle rotation
  const rad = (image.rotation * Math.PI) / 180
  const isRotated = image.rotation % 180 !== 0
  canvas.width = isRotated ? drawH : drawW
  canvas.height = isRotated ? drawW : drawH

  ctx.translate(canvas.width / 2, canvas.height / 2)
  ctx.rotate(rad)
  if (image.flipH) ctx.scale(-1, 1)
  if (image.flipV) ctx.scale(1, -1)

  // Apply CSS filters for edits
  const filterStr = buildFilterString(image.editorSettings)
  ctx.filter = filterStr

  ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH)

  return {
    dataUrl: canvas.toDataURL("image/png"),
    width: canvas.width,
    height: canvas.height,
  }
}

// --- Compress image ---
export function compressImage(
  dataUrl: string,
  quality: QualitySettings,
  outputType: "image/jpeg" | "image/png" = "image/jpeg"
): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => {
      const canvas = document.createElement("canvas")
      canvas.width = img.naturalWidth
      canvas.height = img.naturalHeight
      const ctx = canvas.getContext("2d")
      if (!ctx) return reject(new Error("No canvas context"))

      ctx.drawImage(img, 0, 0)

      const q = quality.preset === "original" ? undefined
        : quality.preset === "high" ? 0.92
        : quality.preset === "medium" ? 0.75
        : quality.preset === "low" ? 0.5
        : quality.jpegQuality

      const result = canvas.toDataURL(outputType, q)
      resolve(result)
    }
    img.onerror = () => reject(new Error("Failed to load image for compression"))
    img.src = dataUrl
  })
}

// --- Create thumbnail ---
export async function createThumbnail(dataUrl: string, maxSize = 200): Promise<string> {
  const img = await loadImage(dataUrl)
  const canvas = document.createElement("canvas")
  const ctx = canvas.getContext("2d")
  if (!ctx) return dataUrl

  const scale = Math.min(maxSize / img.naturalWidth, maxSize / img.naturalHeight, 1)
  canvas.width = img.naturalWidth * scale
  canvas.height = img.naturalHeight * scale
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height)

  return canvas.toDataURL("image/jpeg", 0.7)
}

// --- Sort images ---
export function sortImages(
  images: readonly ImageItem[],
  order: "uploadOrder" | "fileName" | "fileSize" | "reverse"
): readonly ImageItem[] {
  const sorted = [...images]
  switch (order) {
    case "fileName":
      sorted.sort((a, b) => a.name.localeCompare(b.name))
      break
    case "fileSize":
      sorted.sort((a, b) => a.size - b.size)
      break
    case "reverse":
      sorted.reverse()
      break
    default:
      sorted.sort((a, b) => a.uploadedAt - b.uploadedAt)
  }
  return sorted
}

// --- Clamp dimensions ---
export function clampDimensions(width: number, height: number): { width: number; height: number } {
  if (width <= MAX_DIMENSION && height <= MAX_DIMENSION) return { width, height }

  const scale = Math.min(MAX_DIMENSION / width, MAX_DIMENSION / height)
  return {
    width: Math.round(width * scale),
    height: Math.round(height * scale),
  }
}

// --- Format file size ---
export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}
