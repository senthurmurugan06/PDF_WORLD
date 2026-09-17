// ============================================================
// JPG to PDF - PDF Generation Library (pdf-lib)
// ============================================================

import { PDFDocument, rgb, StandardFonts, degrees } from "pdf-lib"
import type { ImageItem, ConversionSettings, PageSizeKey } from "@/types/jpgToPdf"
import { PAGE_SIZES } from "@/types/jpgToPdf"
import { processImage, compressImage, clampDimensions } from "./imageProcessor"

// --- Get page dimensions in points ---
function getPageDimensions(
  pageSize: PageSizeKey,
  _customWidth: number,
  _customHeight: number,
  orientation: "auto" | "portrait" | "landscape"
): { width: number; height: number } {
  if (pageSize === "auto") {
    return { width: 0, height: 0 } // Will be set per image
  }

  const size = PAGE_SIZES[pageSize]
  let w: number = size.width
  let h: number = size.height

  if (pageSize === "tabloid") {
    w = 612
    h = 792
  }

  if (orientation === "landscape") {
    const tmp: number = w
    w = h
    h = tmp
  } else if (orientation === "portrait") {
    // Already portrait
  }

  return { width: w, height: h }
}

// --- Calculate image placement ---
function calculateImagePlacement(
  imgW: number,
  imgH: number,
  pageW: number,
  pageH: number,
  margin: number,
  fit: ConversionSettings["imageFit"]
): { x: number; y: number; w: number; h: number } {
  const availableW = pageW - margin * 2
  const availableH = pageH - margin * 2

  let drawW: number
  let drawH: number
  let x: number
  let y: number

  switch (fit) {
    case "fillPage": {
      const scale = Math.max(availableW / imgW, availableH / imgH)
      drawW = imgW * scale
      drawH = imgH * scale
      break
    }
    case "stretch": {
      drawW = availableW
      drawH = availableH
      break
    }
    case "originalSize": {
      // 1 PDF point = 1 image pixel at 72 DPI
      const scale = 72 / 96 // Assume 96 DPI source
      drawW = imgW * scale
      drawH = imgH * scale
      break
    }
    case "center": {
      const scale = Math.min(availableW / imgW, availableH / imgH, 1)
      drawW = imgW * scale
      drawH = imgH * scale
      break
    }
    case "fitPage":
    default: {
      const scale = Math.min(availableW / imgW, availableH / imgH)
      drawW = imgW * scale
      drawH = imgH * scale
      break
    }
  }

  x = margin + (availableW - drawW) / 2
  y = margin + (availableH - drawH) / 2

  return { x, y, w: drawW, h: drawH }
}

// --- Get background color ---
function getBgColor(bg: ConversionSettings["background"]) {
  switch (bg.type) {
    case "black":
      return rgb(0, 0, 0)
    case "custom": {
      const hex = bg.customColor.replace("#", "")
      const r = parseInt(hex.substring(0, 2), 16) / 255
      const g = parseInt(hex.substring(2, 4), 16) / 255
      const b = parseInt(hex.substring(4, 6), 16) / 255
      return rgb(r, g, b)
    }
    case "white":
    default:
      return rgb(1, 1, 1)
  }
}

// --- Main PDF generation ---
export interface PdfGenerationProgress {
  readonly current: number
  readonly total: number
  readonly phase: "processing" | "embedding" | "metadata"
  readonly message: string
}

export async function generatePdf(
  images: readonly ImageItem[],
  settings: ConversionSettings,
  onProgress?: (progress: PdfGenerationProgress) => void,
  signal?: AbortSignal
): Promise<Blob> {
  if (images.length === 0) {
    throw new Error("No images to convert")
  }

  const pdfDoc = await PDFDocument.create()
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica)

  // Set metadata
  if (settings.metadata.title) pdfDoc.setTitle(settings.metadata.title)
  if (settings.metadata.author) pdfDoc.setAuthor(settings.metadata.author)
  if (settings.metadata.subject) pdfDoc.setSubject(settings.metadata.subject)
  if (settings.metadata.keywords) pdfDoc.setKeywords([settings.metadata.keywords])
  if (settings.metadata.creator) pdfDoc.setCreator(settings.metadata.creator)

  const bgColor = getBgColor(settings.background)
  const totalSteps = images.length

  for (let i = 0; i < images.length; i++) {
    if (signal?.aborted) throw new Error("Generation cancelled")

    const image = images[i]

    onProgress?.({
      current: i + 1,
      total: totalSteps,
      phase: "processing",
      message: `Processing image ${i + 1} of ${totalSteps}: ${image.name}`,
    })

    // Process image (apply edits)
    const processed = await processImage(image)

    // Compress if needed
    let finalDataUrl = processed.dataUrl
    if (settings.quality.preset !== "original") {
      finalDataUrl = await compressImage(processed.dataUrl, settings.quality)
    }

    // Convert data URL to bytes
    const base64 = finalDataUrl.split(",")[1]
    const imageBytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))

    // Determine image format for embedding
    const isPng = finalDataUrl.includes("image/png")
    let embeddedImage
    if (isPng) {
      embeddedImage = await pdfDoc.embedPng(imageBytes)
    } else {
      embeddedImage = await pdfDoc.embedJpg(imageBytes)
    }

    // Get dimensions
    let imgW = processed.width
    let imgH = processed.height

    // Handle auto page size
    let pageW: number
    let pageH: number

    if (settings.pageSize === "auto") {
      const clamped = clampDimensions(imgW, imgH)
      imgW = clamped.width
      imgH = clamped.height

      // Auto page size based on image aspect ratio
      const maxDim = 1440 // 20 inches at 72 DPI
      if (imgW > imgH) {
        pageW = Math.min(imgW, maxDim)
        pageH = (imgW / imgW) * imgH * (pageW / imgW)
      } else {
        pageH = Math.min(imgH, maxDim)
        pageW = (imgH / imgH) * imgW * (pageH / imgH)
      }

      // Normalize to reasonable page size
      if (pageW > 2000 || pageH > 2000) {
        const scale = 2000 / Math.max(pageW, pageH)
        pageW = Math.round(pageW * scale)
        pageH = Math.round(pageH * scale)
      }
    } else {
      const dims = getPageDimensions(settings.pageSize, settings.customPageSize.width, settings.customPageSize.height, settings.orientation)
      pageW = dims.width
      pageH = dims.height
    }

    const rotation = image.rotation % 360
    const page = pdfDoc.addPage([pageW, pageH])

    // Draw background (not for transparent)
    if (settings.background.type !== "transparent") {
      page.drawRectangle({
        x: 0,
        y: 0,
        width: pageW,
        height: pageH,
        color: bgColor,
      })
    }

    onProgress?.({
      current: i + 1,
      total: totalSteps,
      phase: "embedding",
      message: `Embedding image ${i + 1} of ${totalSteps}`,
    })

    // Calculate placement
    const margin = settings.margins.preset === "custom"
      ? Math.max(settings.margins.customTop, settings.margins.customRight, settings.margins.customBottom, settings.margins.customLeft)
      : settings.margins.preset === "none" ? 0
      : settings.margins.preset === "small" ? 18
      : settings.margins.preset === "medium" ? 36
      : 72

    const placement = calculateImagePlacement(imgW, imgH, pageW, pageH, margin, settings.imageFit)

    // Draw image (pdf-lib uses bottom-left origin, we need to flip Y)
    page.drawImage(embeddedImage, {
      x: placement.x,
      y: pageH - placement.y - placement.h,
      width: placement.w,
      height: placement.h,
      rotate: rotation !== 0 ? degrees(rotation) : undefined,
    })

    // Add page label
    const label = `${i + 1} / ${images.length}`
    const labelWidth = font.widthOfTextAtSize(label, 8)
    page.drawText(label, {
      x: (pageW - labelWidth) / 2,
      y: 12,
      size: 8,
      font,
      color: rgb(0.6, 0.6, 0.6),
    })
  }

  onProgress?.({
    current: images.length,
    total: images.length,
    phase: "metadata",
    message: "Finalizing PDF...",
  })

  const pdfBytes = await pdfDoc.save()
  return new Blob([pdfBytes.buffer as ArrayBuffer], { type: "application/pdf" })
}

// --- Generate preview page ---
export async function generatePreviewPage(
  image: ImageItem,
  settings: ConversionSettings
): Promise<{ dataUrl: string; width: number; height: number }> {
  const processed = await processImage(image)
  const canvas = document.createElement("canvas")
  const ctx = canvas.getContext("2d")
  if (!ctx) throw new Error("No canvas context")

  // Preview size (max 800px)
  const maxPreview = 800
  let previewW: number
  let previewH: number

  if (settings.pageSize === "auto") {
    const ratio = processed.width / processed.height
    if (ratio > 1) {
      previewW = Math.min(maxPreview, processed.width)
      previewH = previewW / ratio
    } else {
      previewH = Math.min(maxPreview, processed.height)
      previewW = previewH * ratio
    }
  } else {
    const dims = getPageDimensions(settings.pageSize, settings.customPageSize.width, settings.customPageSize.height, settings.orientation)
    const ratio = dims.width / dims.height
    if (ratio > 1) {
      previewW = maxPreview
      previewH = maxPreview / ratio
    } else {
      previewH = maxPreview
      previewW = maxPreview * ratio
    }
  }

  canvas.width = Math.round(previewW)
  canvas.height = Math.round(previewH)

  // Background
  if (settings.background.type !== "transparent") {
    ctx.fillStyle = settings.background.type === "black" ? "#000"
      : settings.background.type === "custom" ? settings.background.customColor
      : "#fff"
    ctx.fillRect(0, 0, canvas.width, canvas.height)
  }

  const img = await loadImage(processed.dataUrl)
  const placement = calculateImagePlacement(
    processed.width,
    processed.height,
    canvas.width,
    canvas.height,
    0,
    settings.imageFit
  )

  ctx.drawImage(img, placement.x, placement.y, placement.w, placement.h)

  return {
    dataUrl: canvas.toDataURL("image/jpeg", 0.8),
    width: canvas.width,
    height: canvas.height,
  }
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = "anonymous"
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error("Failed to load image"))
    img.src = src
  })
}

// --- Download PDF blob ---
export function downloadPdf(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = filename.endsWith(".pdf") ? filename : `${filename}.pdf`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

// --- Open PDF in new tab ---
export function openPdfInNewTab(blob: Blob): void {
  const url = URL.createObjectURL(blob)
  window.open(url, "_blank")
}
