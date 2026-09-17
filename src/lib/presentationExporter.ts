// ============================================================
// Presentation Exporter - Pluggable Abstraction
// ============================================================
//
// Interface: PresentationExporter
// Implementation: PptxGenJsExporter (client-side via pptxgenjs)
//
// Future replacements: LibreOffice UNO API, MS Office Graph, etc.
// ============================================================

import type {
  ConversionSettings,
  DocumentAnalysis,
  DetectedElement,
  ParagraphData,
  TableData,
  ImageData,
  HeadingData,
  ListData,
  HyperlinkData,
  ConversionResult,
  ElementBounds,
} from "@/types/pdfToPpt"

// --- Engine Interface ---

export interface PresentationExporter {
  /** Generate a PowerPoint presentation from analyzed page data */
  generatePresentation(
    pages: readonly DocumentAnalysis[],
    settings: ConversionSettings,
    fileName: string
  ): Promise<ConversionResult>

  /** Release resources */
  dispose(): void
}

// --- pptxgenjs Implementation ---

interface PptSlide {
  addText: (text: string | Array<Record<string, unknown>>, options?: Record<string, unknown>) => void
  addImage: (options: Record<string, unknown>) => void
  addTable: (rows: unknown[][], options?: Record<string, unknown>) => void
  addShape: (shape: unknown, options?: Record<string, unknown>) => void
  background: { color: string } | { path: string }
}

// Slide dimensions in inches
const SLIDE_SIZES: Record<string, { width: number; height: number }> = {
  widescreen: { width: 13.33, height: 7.5 },
  standard: { width: 10, height: 7.5 },
}

function boundsToSlidePosition(
  bounds: ElementBounds,
  pageWidth: number,
  pageHeight: number,
  slideWidth: number,
  slideHeight: number,
  margin: number = 0.5
): { x: number; y: number; w: number; h: number } {
  const usableWidth = slideWidth - margin * 2
  const usableHeight = slideHeight - margin * 2

  const scaleX = usableWidth / pageWidth
  const scaleY = usableHeight / pageHeight

  return {
    x: margin + bounds.x * scaleX,
    y: margin + bounds.y * scaleY,
    w: Math.max(bounds.width * scaleX, 0.1),
    h: Math.max(bounds.height * scaleY, 0.1),
  }
}

function hexToHexNoHash(color: string): string {
  return color.replace("#", "")
}

export class PptxGenJsExporter implements PresentationExporter {
  async generatePresentation(
    pages: readonly DocumentAnalysis[],
    settings: ConversionSettings,
    fileName: string
  ): Promise<ConversionResult> {
    const PptxGenJS = (await import("pptxgenjs")).default
    const pptx = new PptxGenJS()

    // Configure presentation
    const slideSize = settings.slideSize === "custom"
      ? { width: settings.customWidth, height: settings.customHeight }
      : SLIDE_SIZES[settings.slideSize] || SLIDE_SIZES.widescreen

    if (settings.slideSize === "standard") {
      pptx.layout = "LAYOUT_4x3"
    } else if (settings.slideSize === "widescreen") {
      pptx.layout = "LAYOUT_16x9"
    } else {
      pptx.defineLayout({ name: "CUSTOM", width: slideSize.width, height: slideSize.height })
      pptx.layout = "CUSTOM"
    }

    pptx.author = "PDFWorld"
    pptx.title = fileName.replace(/\.pdf$/i, "")
    pptx.subject = "Converted from PDF"

    let totalSlides = 0
    let totalElements = 0

    for (const page of pages) {
      const slide = pptx.addSlide()

      // Set background
      if (settings.backgroundColor && settings.backgroundColor !== "#FFFFFF") {
        slide.background = { color: hexToHexNoHash(settings.backgroundColor) }
      }

      // Sort elements by vertical position
      const sortedElements = [...page.elements].sort(
        (a, b) => a.bounds.y - b.bounds.y
      )

      for (const element of sortedElements) {
        const added = this.addElementToSlide(
          slide as unknown as PptSlide,
          element,
          page,
          slideSize,
          settings
        )
        if (added) totalElements++
      }

      // If no elements were detected, add the page as an image
      if (sortedElements.length === 0) {
        this.addFallbackText(slide as unknown as PptSlide, page.textContent, slideSize)
      }

      totalSlides++
    }

    // Generate the PPTX blob
    const rawBlob = await pptx.writeFile({ fileName: "presentation" })

    // Ensure we have a native Blob (pptxgenjs may return different types)
    const blob: Blob = typeof rawBlob === "object" && rawBlob !== null && "type" in rawBlob
      ? rawBlob as Blob
      : new Blob([rawBlob as unknown as BlobPart], { type: "application/vnd.openxmlformats-officedocument.presentationml.presentation" })

    const resultFilename = `${fileName.replace(/\.pdf$/i, "")}.${settings.outputFormat}`

    return {
      blob,
      filename: resultFilename,
      format: settings.outputFormat,
      pageCount: pages.length,
      slideCount: totalSlides,
      elementCount: totalElements,
      url: URL.createObjectURL(blob),
    }
  }

  private addElementToSlide(
    slide: PptSlide,
    element: DetectedElement,
    page: DocumentAnalysis,
    slideSize: { width: number; height: number },
    settings: ConversionSettings
  ): boolean {
    const pageDims = this.getPageDimensions(page)
    const pos = boundsToSlidePosition(
      element.bounds,
      pageDims.width,
      pageDims.height,
      slideSize.width,
      slideSize.height
    )

    switch (element.type) {
      case "paragraph":
        return this.addParagraph(slide, element.data as ParagraphData, pos, settings)
      case "heading":
        return this.addHeading(slide, element.data as HeadingData, pos, settings)
      case "table":
        return settings.preserveTables
          ? this.addTable(slide, element.data as TableData, pos)
          : false
      case "image":
        return settings.preserveImages
          ? this.addImage(slide, element.data as ImageData, pos)
          : false
      case "list":
        return settings.preserveLists
          ? this.addList(slide, element.data as ListData, pos, settings)
          : false
      case "hyperlink":
        return settings.preserveHyperlinks
          ? this.addHyperlink(slide, element.data as HyperlinkData, pos)
          : false
      default:
        return false
    }
  }

  private addParagraph(
    slide: PptSlide,
    data: ParagraphData,
    pos: { x: number; y: number; w: number; h: number },
    _settings: ConversionSettings
  ): boolean {
    if (!data.text || data.text.trim().length === 0) return false

    const alignmentMap: Record<string, string> = {
      left: "left",
      center: "center",
      right: "right",
      justify: "left",
    }

    const textRuns: Array<Record<string, unknown>> = [{
      text: data.text,
      options: {
        fontSize: Math.max(8, Math.min(44, Math.round(data.fontSize * 0.72))),
        fontFace: this.mapFontFamily(data.fontFamily),
        color: hexToHexNoHash(data.color || "#000000"),
        bold: data.bold,
        italic: data.italic,
        underline: data.underline ? { type: "sng" } : undefined,
      },
    }]

    slide.addText(textRuns, {
      x: pos.x,
      y: pos.y,
      w: pos.w,
      h: pos.h,
      align: alignmentMap[data.alignment] || "left",
      valign: "top",
      wrap: true,
      shrinkText: true,
    })

    return true
  }

  private addHeading(
    slide: PptSlide,
    data: HeadingData,
    pos: { x: number; y: number; w: number; h: number },
    _settings: ConversionSettings
  ): boolean {
    if (!data.text || data.text.trim().length === 0) return false

    const fontSize = Math.max(12, Math.min(44, Math.round(data.fontSize * 0.72)))

    slide.addText(data.text, {
      x: pos.x,
      y: pos.y,
      w: pos.w,
      h: pos.h,
      fontSize,
      fontFace: this.mapFontFamily(data.fontFamily),
      color: hexToHexNoHash(data.color || "#000000"),
      bold: data.bold || data.level <= 2,
      align: "left",
      valign: "top",
      wrap: true,
      shrinkText: true,
    })

    return true
  }

  private addTable(
    slide: PptSlide,
    data: TableData,
    pos: { x: number; y: number; w: number; h: number }
  ): boolean {
    if (data.cells.length === 0) return false

    const tableRows: unknown[][] = data.cells.map((row) =>
      row.map((cell) => {
        const textRuns: Array<Record<string, unknown>> = [{
          text: cell.text || "",
          options: {
            fontSize: Math.max(8, Math.round((cell.fontSize || 10) * 0.72)),
            fontFace: this.mapFontFamily(cell.fontFamily),
            bold: cell.bold,
            italic: cell.italic,
            color: "000000",
          },
        }]
        return {
          text: textRuns,
          options: {
            fill: cell.backgroundColor ? { color: hexToHexNoHash(cell.backgroundColor) } : undefined,
            colspan: cell.colspan > 1 ? cell.colspan : undefined,
            rowspan: cell.rowspan > 1 ? cell.rowspan : undefined,
            border: { type: "solid", pt: 0.5, color: hexToHexNoHash(data.borderColor || "#000000") },
          },
        }
      })
    )

    slide.addTable(tableRows, {
      x: pos.x,
      y: pos.y,
      w: pos.w,
      h: pos.h,
      border: { type: "solid", pt: 0.5, color: "000000" },
      colW: Array(data.columns).fill(pos.w / data.columns),
    })

    return true
  }

  private addImage(
    slide: PptSlide,
    data: ImageData,
    pos: { x: number; y: number; w: number; h: number }
  ): boolean {
    if (!data.dataUrl) return false

    try {
      slide.addImage({
        data: data.dataUrl,
        x: pos.x,
        y: pos.y,
        w: pos.w,
        h: pos.h,
        sizing: { type: "contain", w: pos.w, h: pos.h },
      })
      return true
    } catch {
      return false
    }
  }

  private addList(
    slide: PptSlide,
    data: ListData,
    pos: { x: number; y: number; w: number; h: number },
    _settings: ConversionSettings
  ): boolean {
    if (data.items.length === 0) return false

    const bulletChar = data.style === "bullet" ? "\u2022 " : ""
    const text = data.items
      .map((item, i) => {
        const prefix = data.style === "numbered" ? `${i + 1}. ` : bulletChar
        return prefix + item
      })
      .join("\n")

    slide.addText(text, {
      x: pos.x,
      y: pos.y,
      w: pos.w,
      h: pos.h,
      fontSize: 14,
      fontFace: "Arial",
      color: "000000",
      align: "left",
      valign: "top",
      wrap: true,
      lineSpacing: 20,
      indentLevel: data.nestingLevel,
      shrinkText: true,
    })

    return true
  }

  private addHyperlink(
    slide: PptSlide,
    data: HyperlinkData,
    pos: { x: number; y: number; w: number; h: number }
  ): boolean {
    if (!data.url) return false

    const link = data.url.startsWith("mailto:") || data.url.startsWith("http")
      ? data.url
      : `https://${data.url}`

    slide.addText(data.text || link, {
      x: pos.x,
      y: pos.y,
      w: pos.w,
      h: pos.h,
      fontSize: 12,
      fontFace: "Arial",
      color: "0563C1",
      hyperlink: { url: link },
      wrap: true,
      shrinkText: true,
    })

    return true
  }

  private addFallbackText(slide: PptSlide, text: string, slideSize: { width: number; height: number }): void {
    if (text && text.trim().length > 0) {
      slide.addText(text.substring(0, 2000), {
        x: 0.5,
        y: 0.5,
        w: slideSize.width - 1,
        h: slideSize.height - 1,
        fontSize: 14,
        fontFace: "Arial",
        color: "333333",
        align: "left",
        valign: "top",
        wrap: true,
        shrinkText: true,
      })
    }
  }

  private getPageDimensions(page: DocumentAnalysis): { width: number; height: number } {
    // Estimate page dimensions from element bounds
    if (page.elements.length > 0) {
      let maxX = 0, maxY = 0
      for (const el of page.elements) {
        maxX = Math.max(maxX, el.bounds.x + el.bounds.width)
        maxY = Math.max(maxY, el.bounds.y + el.bounds.height)
      }
      if (maxX > 0 && maxY > 0) {
        return { width: maxX * 1.1, height: maxY * 1.1 }
      }
    }
    // Default US Letter
    return { width: 612, height: 792 }
  }

  private mapFontFamily(pdfFont: string): string {
    const lower = pdfFont.toLowerCase()
    if (lower.includes("arial") || lower.includes("helvetic")) return "Arial"
    if (lower.includes("times") || lower.includes("serif")) return "Times New Roman"
    if (lower.includes("courier") || lower.includes("mono")) return "Courier New"
    if (lower.includes("georgia")) return "Georgia"
    if (lower.includes("verdana")) return "Verdana"
    if (lower.includes("calibri")) return "Calibri"
    if (lower.includes("consolas")) return "Consolas"
    return "Arial"
  }

  dispose(): void {
    // Nothing to clean up
  }
}

// --- Engine Factory ---

export function createPresentationExporter(): PresentationExporter {
  return new PptxGenJsExporter()
}
