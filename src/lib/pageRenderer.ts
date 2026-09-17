// ============================================================
// PDF to Image - Page Renderer (pdf.js based)
// ============================================================
// Renders PDF pages to canvas. Abstracted from the engine.

import { pdfjsLib } from "./pdfjs"
import type { ConversionSettings } from "@/types/pdfToImage"

export interface RenderResult {
  readonly canvas: HTMLCanvasElement
  readonly width: number
  readonly height: number
}

let currentPdf: pdfjsLib.PDFDocumentProxy | null = null

export async function loadPdfDocument(file: File): Promise<pdfjsLib.PDFDocumentProxy> {
  if (currentPdf) {
    if (typeof (currentPdf as any).destroy === 'function') {
      (currentPdf as any).destroy()
    }
    currentPdf = null
  }

  const arrayBuffer = await file.arrayBuffer()
  const pdf = await pdfjsLib.getDocument({
    data: arrayBuffer,
    useSystemFonts: true,
    disableFontFace: true,
  }).promise

  currentPdf = pdf
  return pdf
}

export function getCurrentPdf(): pdfjsLib.PDFDocumentProxy | null {
  return currentPdf
}

export function destroyCurrentPdf(): void {
  if (currentPdf) {
    if (typeof (currentPdf as any).destroy === 'function') {
      (currentPdf as any).destroy()
    }
    currentPdf = null
  }
}

export async function renderPageToCanvas(
  pdf: pdfjsLib.PDFDocumentProxy,
  pageIndex: number,
  settings: ConversionSettings
): Promise<RenderResult> {
  const page = await pdf.getPage(pageIndex + 1)
  const baseViewport = page.getViewport({ scale: 1 })

  // Calculate scale based on DPI
  const dpi = settings.resolutionPreset === "custom"
    ? settings.customDpi
    : settings.resolutionPreset === "screen" ? 72
    : settings.resolutionPreset === "hd" ? 150
    : settings.resolutionPreset === "print" ? 200
    : settings.resolutionPreset === "highPrint" ? 300
    : settings.resolutionPreset === "archive" ? 600
    : 300

  let scale = dpi / 72 // pdf.js uses 72 DPI as base

  // Apply custom dimensions if set
  if (settings.imageSettings.width && !settings.imageSettings.height) {
    scale = settings.imageSettings.width / baseViewport.width
  } else if (settings.imageSettings.height && !settings.imageSettings.width) {
    scale = settings.imageSettings.height / baseViewport.height
  } else if (settings.imageSettings.width && settings.imageSettings.height) {
    const scaleX = settings.imageSettings.width / baseViewport.width
    const scaleY = settings.imageSettings.height / baseViewport.height
    scale = settings.imageSettings.maintainAspectRatio ? Math.min(scaleX, scaleY) : scaleX
  }

  const viewport = page.getViewport({ scale })

  const canvas = document.createElement("canvas")
  canvas.width = Math.round(viewport.width)
  canvas.height = Math.round(viewport.height)
  const ctx = canvas.getContext("2d")
  if (!ctx) throw new Error("Could not create canvas context")

  // Fill background
  ctx.fillStyle = settings.imageSettings.backgroundColor
  ctx.fillRect(0, 0, canvas.width, canvas.height)

  await page.render({
    canvas,
    canvasContext: ctx,
    viewport,
  }).promise

  return {
    canvas,
    width: canvas.width,
    height: canvas.height,
  }
}

export async function renderThumbnail(
  pdf: pdfjsLib.PDFDocumentProxy,
  pageIndex: number,
  maxWidth: number = 200,
  maxHeight: number = 280
): Promise<string> {
  const page = await pdf.getPage(pageIndex + 1)
  const baseViewport = page.getViewport({ scale: 1 })

  const scale = Math.min(maxWidth / baseViewport.width, maxHeight / baseViewport.height)
  const viewport = page.getViewport({ scale })

  const canvas = document.createElement("canvas")
  canvas.width = Math.round(viewport.width)
  canvas.height = Math.round(viewport.height)
  const ctx = canvas.getContext("2d")
  if (!ctx) return ""

  ctx.fillStyle = "#ffffff"
  ctx.fillRect(0, 0, canvas.width, canvas.height)

  await page.render({
    canvas,
    canvasContext: ctx,
    viewport,
  }).promise

  return canvas.toDataURL("image/jpeg", 0.6)
}
