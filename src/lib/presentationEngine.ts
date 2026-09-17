// ============================================================
// PPT to PDF - Presentation Conversion Engine
// ============================================================
// Abstraction layer for presentation-to-PDF conversion.
// Initially uses client-side JSZip extraction.
// Future: LibreOffice, OnlyOffice, MS Graph, Cloud APIs.

import type { SlideInfo, ConversionSettings } from "@/types/ppt"

// --- Engine Interface (replaceable) ---
export interface PresentationConversionEngine {
  readonly name: string
  loadPresentation(file: File): Promise<PresentationData>
  generateSlidePreview(slideIndex: number, width: number, height: number): Promise<string>
  convertToPDF(settings: ConversionSettings, onProgress?: (progress: number, message: string) => void, signal?: AbortSignal): Promise<Blob>
  cancel(): void
  dispose(): void
}

// --- Presentation Data (engine-agnostic) ---
export interface PresentationData {
  readonly fileName: string
  readonly slideCount: number
  readonly slides: readonly SlideInfo[]
  readonly metadata: PresentationMetadata
}

export interface PresentationMetadata {
  readonly title: string
  readonly author: string
  readonly subject: string
  readonly creationDate: string
}

// --- Client-Side Implementation (JSZip-based) ---
// Extracts slide images from PPTX (which is a ZIP of XML + media).
// Falls back to basic text extraction for .ppt if possible.

import JSZip from "jszip"

interface PptxSlide {
  readonly index: number
  readonly xml: string
  readonly images: readonly SlideImage[]
  readonly width: number
  readonly height: number
}

interface SlideImage {
  readonly path: string
  readonly data: ArrayBuffer
  readonly contentType: string
}

function emuToPixels(emu: number, dpi = 96): number {
  return Math.round((emu / 914400) * dpi)
}

function getSlideDimensionsFromXml(slideXml: string): { width: number; height: number } {
  try {
    const parser = new DOMParser()
    const doc = parser.parseFromString(slideXml, "application/xml")
    const cSld = doc.querySelector("p:cSld")
    if (cSld) {
      const attrs = cSld.getAttribute("cx") ? cSld : null
      if (attrs) {
        const cx = parseInt(attrs.getAttribute("cx") || "0", 10)
        const cy = parseInt(attrs.getAttribute("cy") || "0", 10)
        if (cx > 0 && cy > 0) return { width: emuToPixels(cx), height: emuToPixels(cy) }
      }
    }
    // Try presentation.xml for slide dimensions
    return { width: 960, height: 720 }
  } catch {
    return { width: 960, height: 720 }
  }
}

export class ClientPresentationEngine implements PresentationConversionEngine {
  readonly name = "client-jszip"
  private zip: JSZip | null = null
  private slideData: PptxSlide[] = []
  private cancelled = false

  async loadPresentation(file: File): Promise<PresentationData> {
    this.cancelled = false

    // Check file extension
    const ext = file.name.split(".").pop()?.toLowerCase()
    if (ext === "ppt") {
      throw new Error(
        "Old .ppt format is not supported. Please save your file as .pptx in PowerPoint and try again."
      )
    }

    const arrayBuffer = await file.arrayBuffer()
    try {
      this.zip = await JSZip.loadAsync(arrayBuffer)
    } catch {
      throw new Error(
        "Could not read this file. Please ensure it is a valid PPTX file (not password-protected or corrupted)."
      )
    }

    const slides: SlideInfo[] = []
    const slideData: PptxSlide[] = []

    // Find slide XML files
    const slideFiles: string[] = []
    this.zip.forEach((path) => {
      if (path.match(/ppt\/slides\/slide\d+\.xml$/)) {
        slideFiles.push(path)
      }
    })
    slideFiles.sort((a, b) => {
      const numA = parseInt(a.match(/slide(\d+)\.xml/)?.[1] || "0", 10)
      const numB = parseInt(b.match(/slide(\d+)\.xml/)?.[1] || "0", 10)
      return numA - numB
    })

    // Find all media images
    const mediaMap = new Map<string, ArrayBuffer>()
    this.zip.forEach((path, _entry) => {
      if (path.startsWith("ppt/media/") && !path.endsWith("/")) {
        // Will be loaded on demand
        mediaMap.set(path, new ArrayBuffer(0))
      }
    })

    // Parse slide dimensions from presentation.xml
    let slideWidth = 960
    let slideHeight = 720
    try {
      const presXml = await this.zip.file("ppt/presentation.xml")?.async("text")
      if (presXml) {
        const dims = getSlideDimensionsFromXml(presXml)
        slideWidth = dims.width
        slideHeight = dims.height
      }
    } catch {
      // Use defaults
    }

    for (let i = 0; i < slideFiles.length; i++) {
      const slidePath = slideFiles[i]
      const xml = await this.zip.file(slidePath)?.async("text") || ""

      // Extract images referenced in this slide
      const images: SlideImage[] = []
      const relPath = slidePath.replace("ppt/slides/", "ppt/slides/_rels/").replace(".xml", ".xml.rels")
      try {
        const relsXml = await this.zip.file(relPath)?.async("text")
        if (relsXml) {
          const relDoc = new DOMParser().parseFromString(relsXml, "application/xml")
          const rels = relDoc.querySelectorAll("Relationship")
          for (const rel of Array.from(rels)) {
            const target = rel.getAttribute("Target")
            if (target && (target.endsWith(".png") || target.endsWith(".jpg") || target.endsWith(".jpeg") || target.endsWith(".gif") || target.endsWith(".emf") || target.endsWith(".wmf"))) {
              const fullPath = `ppt/${target.replace(/^\.\.\//, "")}`
              const file = this.zip?.file(fullPath)
              if (file) {
                const data = await file.async("arraybuffer")
                const ext = fullPath.split(".").pop()?.toLowerCase() || "png"
                const contentType = ext === "jpg" ? "image/jpeg" : ext === "jpeg" ? "image/jpeg" : ext === "gif" ? "image/gif" : "image/png"
                images.push({ path: fullPath, data, contentType })
              }
            }
          }
        }
      } catch {
        // No rels file
      }

      const { width, height } = getSlideDimensionsFromXml(xml)
      slideData.push({ index: i, xml, images, width: width || slideWidth, height: height || slideHeight })

      slides.push({
        index: i,
        width: width || slideWidth,
        height: height || slideHeight,
        thumbnail: null,
        notes: "",
      })
    }

    this.slideData = slideData

    if (slides.length === 0) {
      throw new Error(
        "No slides found in this file. It may be a template or empty presentation. Please try a different file."
      )
    }

    // Extract metadata
    let metadata: PresentationData["metadata"] = { title: file.name, author: "", subject: "", creationDate: "" }
    try {
      const docProps = await this.zip.file("docProps/core.xml")?.async("text")
      if (docProps) {
        const doc = new DOMParser().parseFromString(docProps, "application/xml")
        const title = doc.querySelector("dc:title")?.textContent || ""
        const author = doc.querySelector("dc:creator")?.textContent || ""
        const subject = doc.querySelector("dc:subject")?.textContent || ""
        metadata = { title: title || file.name, author, subject, creationDate: "" }
      }
    } catch {
      // Use defaults
    }

    return {
      fileName: file.name,
      slideCount: slides.length,
      slides,
      metadata,
    }
  }

  async generateSlidePreview(_slideIndex: number, width: number, height: number): Promise<string> {
    if (!this.zip || _slideIndex >= this.slideData.length) {
      return this.createBlankThumbnail(width, height)
    }

    const slide = this.slideData[_slideIndex]

    // Render slide to canvas
    const canvas = document.createElement("canvas")
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext("2d")
    if (!ctx) return this.createBlankThumbnail(width, height)

    // White background
    ctx.fillStyle = "#ffffff"
    ctx.fillRect(0, 0, width, height)

    // Scale to fit
    const scaleX = width / (slide.width || 960)
    const scaleY = height / (slide.height || 720)
    const scale = Math.min(scaleX, scaleY)

    const offsetX = (width - (slide.width || 960) * scale) / 2
    const offsetY = (height - (slide.height || 720) * scale) / 2

    // Draw images from the slide
    for (const img of slide.images) {
      try {
        const blob = new Blob([img.data], { type: img.contentType })
        const url = URL.createObjectURL(blob)
        const image = await loadImage(url)
        const imgW = image.naturalWidth * scale
        const imgH = image.naturalHeight * scale
        ctx.drawImage(image, offsetX, offsetY + (offsetY * 0.3), imgW, imgH)
        URL.revokeObjectURL(url)
      } catch {
        // Skip broken images
      }
    }

    // Draw slide number
    ctx.fillStyle = "#999999"
    ctx.font = `${Math.max(10, Math.round(12 * scale))}px sans-serif`
    ctx.textAlign = "center"
    ctx.fillText(`Slide ${_slideIndex + 1}`, width / 2, height - 10)

    return canvas.toDataURL("image/jpeg", 0.8)
  }

  async convertToPDF(
    settings: ConversionSettings,
    onProgress?: (progress: number, message: string) => void,
    signal?: AbortSignal
  ): Promise<Blob> {
    if (!this.zip || this.slideData.length === 0) {
      throw new Error("No presentation loaded")
    }

    // Dynamically import pdf-lib
    const { PDFDocument, rgb, StandardFonts } = await import("pdf-lib")

    const pdfDoc = await PDFDocument.create()

    // Set metadata
    if (settings.metadata.title) pdfDoc.setTitle(settings.metadata.title)
    if (settings.metadata.author) pdfDoc.setAuthor(settings.metadata.author)
    if (settings.metadata.subject) pdfDoc.setSubject(settings.metadata.subject)
    if (settings.metadata.keywords) pdfDoc.setKeywords([settings.metadata.keywords])
    if (settings.metadata.creator) pdfDoc.setCreator(settings.metadata.creator)

    const font = await pdfDoc.embedFont(StandardFonts.Helvetica)
    const totalSlides = this.slideData.length

    for (let i = 0; i < totalSlides; i++) {
      if (signal?.aborted) throw new Error("Conversion cancelled")
      if (this.cancelled) throw new Error("Conversion cancelled")

      onProgress?.(((i + 1) / totalSlides) * 100, `Converting slide ${i + 1} of ${totalSlides}`)

      const slide = this.slideData[i]
      const slideW = slide.width || 960
      const slideH = slide.height || 720

      let pageW: number
      let pageH: number

      if (settings.pageSize === "auto") {
        pageW = slideW * (72 / 96) // Convert pixels at 96dpi to points at 72dpi
        pageH = slideH * (72 / 96)
      } else {
        const size = PAGE_SIZES_MAP[settings.pageSize]
        pageW = size.width
        pageH = size.height
        if (settings.orientation === "landscape" && pageW < pageH) {
          const tmp = pageW; pageW = pageH; pageH = tmp
        } else if (settings.orientation === "portrait" && pageW > pageH) {
          const tmp = pageW; pageW = pageH; pageH = tmp
        }
      }

      const margin = settings.margins.preset === "custom"
        ? Math.max(settings.margins.customTop, settings.margins.customRight, settings.margins.customBottom, settings.margins.customLeft)
        : settings.margins.preset === "none" ? 0
        : settings.margins.preset === "small" ? 18
        : settings.margins.preset === "medium" ? 36
        : 72

      const page = pdfDoc.addPage([pageW, pageH])

      // White background
      page.drawRectangle({ x: 0, y: 0, width: pageW, height: pageH, color: rgb(1, 1, 1) })

      // Calculate placement based on scaling mode
      const availW = pageW - margin * 2
      const availH = pageH - margin * 2
      let drawW: number
      let drawH: number
      let drawX: number
      let drawY: number

      switch (settings.scaling) {
        case "stretch":
          drawW = availW
          drawH = availH
          break
        case "center": {
          const s = Math.min(1, Math.min(availW / slideW, availH / slideH))
          drawW = slideW * s
          drawH = slideH * s
          break
        }
        case "maintainAspect": {
          const s = Math.min(availW / slideW, availH / slideH)
          drawW = slideW * s
          drawH = slideH * s
          break
        }
        case "fitPage":
        default: {
          const s = Math.min(availW / slideW, availH / slideH)
          drawW = slideW * s
          drawH = slideH * s
          break
        }
      }

      drawX = margin + (availW - drawW) / 2
      drawY = margin + (availH - drawH) / 2

      // Draw slide images
      for (const img of slide.images) {
        try {
          let embedded
          const isJpeg = img.contentType.includes("jpeg") || img.contentType.includes("jpg")
          if (isJpeg) {
            embedded = await pdfDoc.embedJpg(img.data)
          } else {
            embedded = await pdfDoc.embedPng(img.data)
          }
          page.drawImage(embedded, {
            x: drawX,
            y: pageH - drawY - drawH,
            width: drawW,
            height: drawH,
          })
        } catch {
          // Skip unembeddable images
        }
      }

      // Slide number label
      const label = `${i + 1} / ${totalSlides}`
      const labelW = font.widthOfTextAtSize(label, 8)
      page.drawText(label, {
        x: (pageW - labelW) / 2,
        y: 12,
        size: 8,
        font,
        color: rgb(0.6, 0.6, 0.6),
      })
    }

    onProgress?.(100, "Finalizing PDF...")
    const pdfBytes = await pdfDoc.save()
    const pdfArray = pdfBytes instanceof Uint8Array ? pdfBytes : new Uint8Array(pdfBytes as any)
    return new Blob([pdfArray], { type: "application/pdf" })
  }

  cancel(): void {
    this.cancelled = true
  }

  dispose(): void {
    this.cancel()
    this.zip = null
    this.slideData = []
  }

  private createBlankThumbnail(width: number, height: number): string {
    const canvas = document.createElement("canvas")
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext("2d")
    if (!ctx) return ""
    ctx.fillStyle = "#f3f4f6"
    ctx.fillRect(0, 0, width, height)
    ctx.fillStyle = "#9ca3af"
    ctx.font = "14px sans-serif"
    ctx.textAlign = "center"
    ctx.fillText("Preview", width / 2, height / 2)
    return canvas.toDataURL("image/jpeg", 0.6)
  }
}

// --- PDF Page Sizes ---
const PAGE_SIZES_MAP: Record<string, { width: number; height: number }> = {
  a3: { width: 841.89, height: 1190.55 },
  a4: { width: 595.28, height: 841.89 },
  a5: { width: 419.53, height: 595.28 },
  letter: { width: 612, height: 792 },
  legal: { width: 612, height: 1008 },
  tabloid: { width: 792, height: 1224 },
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

// --- Factory ---
export function createPresentationEngine(): PresentationConversionEngine {
  return new ClientPresentationEngine()
}
