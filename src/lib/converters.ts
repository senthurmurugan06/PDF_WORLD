import { jsPDF } from "jspdf"
import autoTable from "jspdf-autotable"
import { PDFDocument, PDFName, degrees, rgb, StandardFonts } from "pdf-lib"
import * as XLSX from "xlsx"
import JSZip from "jszip"
import html2canvas from "html2canvas"
import { convertWordToPdf } from "./wordToPdfEngine"

// Suppress unused import warnings
void html2canvas

// ─── Public Helpers ──────────────────────────────────────────────────────────

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

export interface ConversionResult {
  blob: Blob
  filename: string
}

// ─── Private Helpers ─────────────────────────────────────────────────────────

function readFileAsArrayBuffer(file: File): Promise<ArrayBuffer> {
  return new Promise((res, rej) => {
    const reader = new FileReader()
    reader.onload = () => res(reader.result as ArrayBuffer)
    reader.onerror = () => rej(reader.error)
    reader.readAsArrayBuffer(file)
  })
}

/**
 * Load a PDF with a clear, user-facing error. pdf-lib's raw errors
 * (e.g. TypeError reading 'Pages' on a corrupt file) must never be
 * the only feedback: the UI shows this message in a toast.
 */
export async function loadPdfDocument(
  buf: ArrayBuffer,
  fileName?: string,
  options?: Parameters<typeof PDFDocument.load>[1],
): Promise<PDFDocument> {
  if (!buf || buf.byteLength === 0) {
    throw new Error(
      `${fileName ?? "This file"} is empty (0 bytes) and cannot be processed.`,
    )
  }
  try {
    const doc = await PDFDocument.load(buf, options)
    if (doc.getPageCount() === 0) {
      throw new Error("no pages")
    }
    return doc
  } catch (err) {
    const message = err instanceof Error ? err.message : ""
    if (/encrypt|password/i.test(message)) {
      throw new Error(
        "Could not open this PDF: it is password-protected. Unlock it first, then try again.",
      )
    }
    throw new Error(
      `Could not open this PDF${fileName ? ` (${fileName})` : ""}: the file appears to be corrupt or damaged, or it is not a valid PDF.`,
    )
  }
}

function readFileAsDataURL(file: File): Promise<string> {
  return new Promise((res, rej) => {
    const reader = new FileReader()
    reader.onload = () => res(reader.result as string)
    reader.onerror = () => rej(reader.error)
    reader.readAsDataURL(file)
  })
}

function readFileAsText(file: File): Promise<string> {
  return new Promise((res, rej) => {
    const reader = new FileReader()
    reader.onload = () => res(reader.result as string)
    reader.onerror = () => rej(reader.error)
    reader.readAsText(file)
  })
}

function getImageDimensions(src: string): Promise<{ w: number; h: number }> {
  return new Promise((res, rej) => {
    const img = new Image()
    img.onload = () => res({ w: img.naturalWidth, h: img.naturalHeight })
    img.onerror = rej
    img.src = src
  })
}

/**
 * Renders an HTML element into a jsPDF, splitting across A4 pages
 * by capturing the full element as a canvas and slicing it.
 */
async function renderElementToPdf(element: HTMLElement): Promise<jsPDF> {
  const A4_W_PX = 794   // A4 at 96dpi ≈ 794px wide
  const A4_H_PX = 1123  // A4 at 96dpi ≈ 1123px tall
  const SCALE   = 3     // 3× for ultra-sharp rendering

  // Make the element temporarily visible for rendering
  element.style.width = `${A4_W_PX}px`
  element.style.position = "fixed"
  element.style.top = "-9999px"
  element.style.left = "0"
  document.body.appendChild(element)

  // Wait a tick for fonts / images to settle
  await new Promise(r => setTimeout(r, 300))

  const canvas = await html2canvas(element, {
    scale: SCALE,
    useCORS: true,
    allowTaint: true,
    backgroundColor: "#ffffff",
    width: A4_W_PX,
  })

  document.body.removeChild(element)

  const doc = new jsPDF({ unit: "px", format: "a4", orientation: "portrait" })
  const docW = doc.internal.pageSize.getWidth()
  const docH = doc.internal.pageSize.getHeight()

  const totalH = canvas.height / SCALE
  const totalPages = Math.ceil(totalH / A4_H_PX)

  for (let page = 0; page < totalPages; page++) {
    if (page > 0) doc.addPage()

    // Slice the portion of the canvas for this page
    const sliceCanvas = document.createElement("canvas")
    sliceCanvas.width  = canvas.width
    sliceCanvas.height = Math.min(A4_H_PX * SCALE, canvas.height - page * A4_H_PX * SCALE)
    const ctx = sliceCanvas.getContext("2d")!
    ctx.drawImage(
      canvas,
      0, page * A4_H_PX * SCALE,          // source x, y
      canvas.width, sliceCanvas.height,     // source w, h
      0, 0,                                 // dest x, y
      sliceCanvas.width, sliceCanvas.height // dest w, h
    )

    const imgData = sliceCanvas.toDataURL("image/png")
    doc.addImage(imgData, "PNG", 0, 0, docW, docH)
  }

  return doc
}

// ─── Converters ──────────────────────────────────────────────────────────────

/** JPG / PNG / Image → PDF */
export async function imagesToPdf(files: File[]): Promise<ConversionResult> {
  if (files.length === 0) {
    throw new Error("No files provided")
  }

  const firstDataUrl = await readFileAsDataURL(files[0])
  const firstDimensions = await getImageDimensions(firstDataUrl)
  
  const maxW = 1400
  const firstScale = firstDimensions.w > maxW ? maxW / firstDimensions.w : 1
  const firstImgW = firstDimensions.w * firstScale
  const firstImgH = firstDimensions.h * firstScale

  const doc = new jsPDF({
    orientation: firstImgW > firstImgH ? "l" : "p",
    unit: "px",
    format: [firstImgW, firstImgH],
    compress: true
  })

  doc.addImage(
    firstDataUrl, 
    files[0].type === "image/png" ? "PNG" : "JPEG", 
    0, 
    0, 
    firstImgW, 
    firstImgH
  )

  for (let i = 1; i < files.length; i++) {
    const file = files[i]
    const dataUrl = await readFileAsDataURL(file)
    const { w, h } = await getImageDimensions(dataUrl)
    const scale = w > maxW ? maxW / w : 1
    const imgW  = w * scale
    const imgH  = h * scale

    doc.addPage([imgW, imgH], imgW > imgH ? "l" : "p")
    doc.addImage(dataUrl, file.type === "image/png" ? "PNG" : "JPEG", 0, 0, imgW, imgH)
  }

  const blob = doc.output("blob")
  const baseName = files[0].name.replace(/\.[^.]+$/, "")
  return { blob, filename: `${baseName}.pdf` }
}

/**
 * DOCX → PDF  
 * Uses the unified conversion pipeline: LibreOffice primary, Mammoth+pdf-lib fallback.
 * Text is searchable, selectable, and remains sharp at high zoom levels.
 */
export async function wordToPdf(files: File[]): Promise<ConversionResult> {
  const { executeConversionPipeline } = await import("./conversionPipeline/ConversionPipeline")
  const { convertWordToPdf } = await import("./wordToPdfEngine")

  const result = await executeConversionPipeline(
    { file: files[0] },
    async (f) => {
      // Client-side fallback using Mammoth + pdf-lib
      const { convertWordToPdf: clientConvert } = await import("./wordToPdfEngine")
      return clientConvert(f)
    }
  )

  if (!result.success || !result.blob) {
    throw new Error(result.errors.join('; ') || 'Conversion failed')
  }

  return { blob: result.blob, filename: result.filename }
}


/**
 * XLSX / XLS → PDF  
 * Uses the unified conversion pipeline: LibreOffice primary, SheetJS+jsPDF fallback.
 * LibreOffice preserves worksheets, print areas, column widths, charts, and formatting.
 */
export async function excelToPdf(files: File[]): Promise<ConversionResult> {
  const { executeConversionPipeline } = await import("./conversionPipeline/ConversionPipeline")

  const result = await executeConversionPipeline(
    { file: files[0] },
    async (f) => {
      // Client-side fallback: SheetJS + jsPDF
      const buf = await readFileAsArrayBuffer(f)
      const workbook = XLSX.read(buf, { type: "array" })
      const doc = new jsPDF({ unit: "mm", format: "a4", orientation: "landscape" })
      let isFirst = true

      for (const sheetName of workbook.SheetNames) {
        const sheet = workbook.Sheets[sheetName]
        const data: string[][] = XLSX.utils.sheet_to_json(sheet, {
          header: 1,
          defval: "",
          blankrows: false,
        }) as string[][]

        if (!data || data.length === 0) continue
        if (!isFirst) doc.addPage()
        isFirst = false

        doc.setFontSize(13)
        doc.setFont("helvetica", "bold")
        doc.text(`Sheet: ${sheetName}`, 14, 12)

        const head = [data[0].map(c => String(c))]
        const body = data.slice(1).map(row => row.map(c => String(c)))

        autoTable(doc, {
          head,
          body,
          startY: 18,
          styles: {
            fontSize: 8,
            cellPadding: 2,
            overflow: "linebreak",
          },
          headStyles: {
            fillColor: [37, 99, 235],
            textColor: 255,
            fontStyle: "bold",
          },
          alternateRowStyles: { fillColor: [245, 247, 255] },
        })
      }

      return doc.output("blob")
    }
  )

  if (!result.success || !result.blob) {
    throw new Error(result.errors.join('; ') || 'Conversion failed')
  }

  return { blob: result.blob, filename: result.filename }
}

/**
 * PPTX → PDF  
 * Uses the unified conversion pipeline: LibreOffice primary, JSZip+pdf-lib fallback.
 * LibreOffice renders all text, shapes, images, charts, and backgrounds faithfully.
 */
export async function pptToPdf(files: File[]): Promise<ConversionResult> {
  const { executeConversionPipeline } = await import("./conversionPipeline/ConversionPipeline")

  const result = await executeConversionPipeline(
    { file: files[0] },
    async (f) => {
      // Client-side fallback: parse XML text from PPTX
      const buf = await readFileAsArrayBuffer(f)
      const zip = await JSZip.loadAsync(buf)
      const slideKeys = Object.keys(zip.files)
        .filter(k => k.match(/ppt\/slides\/slide\d+\.xml$/))
        .sort((a, b) => {
          const na = parseInt(a.match(/slide(\d+)/)?.[1] || "0")
          const nb = parseInt(b.match(/slide(\d+)/)?.[1] || "0")
          return na - nb
        })

      const doc = new jsPDF({ unit: "mm", format: "a4", orientation: "landscape" })
      const docW = doc.internal.pageSize.getWidth()
      const docH = doc.internal.pageSize.getHeight()

      for (let i = 0; i < slideKeys.length; i++) {
        if (i > 0) doc.addPage()
        const xml = await zip.files[slideKeys[i]].async("text")
        const titleMatch = xml.match(/<p:ph[^>]*(?:type="title"|idx="0")[^>]*>[\s\S]*?<a:t>([\s\S]*?)<\/a:t>/)
        const title = titleMatch ? titleMatch[1].replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").trim() : `Slide ${i + 1}`
        const allText = [...xml.matchAll(/<a:t>([\s\S]*?)<\/a:t>/g)]
          .map(m => m[1].replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").trim())
          .filter(Boolean)
        const bodyLines = allText.filter(t => t !== title)
        doc.setFillColor(248, 250, 255)
        doc.rect(0, 0, docW, docH, "F")
        doc.setFillColor(37, 99, 235)
        doc.rect(0, 0, docW, 8, "F")
        doc.setFontSize(9)
        doc.setTextColor(150, 150, 180)
        doc.text(`${i + 1} / ${slideKeys.length}`, docW - 14, 14, { align: "right" })
        doc.setFontSize(22)
        doc.setFont("helvetica", "bold")
        doc.setTextColor(20, 30, 80)
        const wrappedTitle = doc.splitTextToSize(title, docW - 30)
        doc.text(wrappedTitle, 15, 24)
        doc.setDrawColor(200, 210, 240)
        doc.setLineWidth(0.4)
        const titleEndY = 24 + wrappedTitle.length * 8
        doc.line(15, titleEndY + 2, docW - 15, titleEndY + 2)
        doc.setFontSize(11)
        doc.setFont("helvetica", "normal")
        doc.setTextColor(40, 50, 80)
        let y = titleEndY + 10
        for (const line of bodyLines) {
          if (y > docH - 15) break
          const wrapped = doc.splitTextToSize(`• ${line}`, docW - 30)
          doc.text(wrapped, 15, y)
          y += wrapped.length * 6 + 2
        }
      }

      return doc.output("blob")
    }
  )

  if (!result.success || !result.blob) {
    throw new Error(result.errors.join('; ') || 'Conversion failed')
  }

  return { blob: result.blob, filename: result.filename }
}

/**
 * HTML file → PDF  
 * Parses and renders the HTML in a hidden iframe-like container,
 * then captures it faithfully with html2canvas.
 */
export async function htmlToPdf(files: File[]): Promise<ConversionResult> {
  const html = await readFileAsText(files[0])

  const container = document.createElement("div")
  container.style.background = "#fff"
  container.style.color = "#000"
  container.innerHTML = html

  const doc  = await renderElementToPdf(container)
  const blob = doc.output("blob")
  const baseName = files[0].name.replace(/\.[^.]+$/, "")
  return { blob, filename: `${baseName}.pdf` }
}

// ─── PDF-to-PDF Tools ────────────────────────────────────────────────────────

export async function mergePdfs(files: File[]): Promise<ConversionResult> {
  const merged = await PDFDocument.create()
  for (const file of files) {
    const buf = await readFileAsArrayBuffer(file)
    const src = await loadPdfDocument(buf, file.name)
    const pages = await merged.copyPages(src, src.getPageIndices())
    pages.forEach(p => merged.addPage(p))
  }
  const bytes = await merged.save()
  return { blob: new Blob([bytes as any], { type: "application/pdf" }), filename: "merged.pdf" }
}

export async function splitPdf(files: File[]): Promise<ConversionResult[]> {
  const buf  = await readFileAsArrayBuffer(files[0])
  const src  = await loadPdfDocument(buf, files[0].name)
  const base = files[0].name.replace(/\.[^.]+$/, "")
  const results: ConversionResult[] = []

  for (let i = 0; i < src.getPageCount(); i++) {
    const out = await PDFDocument.create()
    const [page] = await out.copyPages(src, [i])
    out.addPage(page)
    const bytes = await out.save()
    results.push({ blob: new Blob([bytes as any], { type: "application/pdf" }), filename: `${base}_page${i + 1}.pdf` })
  }
  return results
}

export async function rotatePdf(
  files: File[], 
  pageRotations?: { fileIndex: number; pageNumber: number; rotation: number }[]
): Promise<ConversionResult | ConversionResult[]> {
  const results: ConversionResult[] = []
  for (let i = 0; i < files.length; i++) {
    const file = files[i]
    const buf = await readFileAsArrayBuffer(file)
    const doc = await loadPdfDocument(buf, file.name)
    
    const pages = doc.getPages()
    pages.forEach((p, idx) => {
      const pageNum = idx + 1
      const match = pageRotations?.find(r => r.fileIndex === i && r.pageNumber === pageNum)
      const deg = match ? match.rotation : 90
      p.setRotation(degrees((p.getRotation().angle + deg) % 360))
    })

    const bytes = await doc.save()
    const base = file.name.replace(/\.[^.]+$/, "")
    results.push({ blob: new Blob([bytes as any], { type: "application/pdf" }), filename: `${base}_rotated.pdf` })
  }
  return results.length === 1 ? results[0] : results
}

export async function compressPdf(files: File[]): Promise<ConversionResult> {
  const buf  = await readFileAsArrayBuffer(files[0])
  const doc  = await loadPdfDocument(buf, files[0].name, { updateMetadata: false })
  const bytes = await doc.save({ useObjectStreams: true })
  const base  = files[0].name.replace(/\.[^.]+$/, "")
  return { blob: new Blob([bytes as any], { type: "application/pdf" }), filename: `${base}_compressed.pdf` }
}

export interface PageNumberOptions {
  pageMode?: "single" | "facing"
  numPosition?: "top-left" | "top-center" | "top-right" | "bottom-left" | "bottom-center" | "bottom-right"
  numMargin?: "recommended" | "small" | "large"
  firstNumber?: number
  fromPage?: number
  toPage?: number
  customText?: string
  color?: string
  fontSize?: number
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace("#", "")
  const r = parseInt(clean.substring(0, 2), 16) / 255
  const g = parseInt(clean.substring(2, 4), 16) / 255
  const b = parseInt(clean.substring(4, 6), 16) / 255
  return { r, g, b }
}

export async function addPageNumbers(files: File[], options?: PageNumberOptions): Promise<ConversionResult> {
  const buf   = await readFileAsArrayBuffer(files[0])
  const doc   = await loadPdfDocument(buf, files[0].name)
  const pages = doc.getPages()

  // Embed standard Helvetica font to guarantee rendering in all browsers/readers
  const font = await doc.embedFont(StandardFonts.Helvetica)

  const mode = options?.pageMode ?? "single"
  const position = options?.numPosition ?? "bottom-right"
  const marginType = options?.numMargin ?? "recommended"
  const firstNum = Number(options?.firstNumber ?? 1)
  const fromPg = Number(options?.fromPage ?? 1)
  const toPg = Number(options?.toPage ?? pages.length)
  const customTxt = options?.customText ?? ""
  const colorHex = options?.color ?? "#000000"
  const rgbColor = hexToRgb(colorHex)
  const fontSize = Number(options?.fontSize ?? 14)

  // Margins
  let margin = 36 // 0.5 inches standard margin
  if (marginType === "small") margin = 18 // 0.25 inches
  else if (marginType === "large") margin = 54 // 0.75 inches

  pages.forEach((page, idx) => {
    const pageNum = idx + 1
    if (pageNum < fromPg || pageNum > toPg) return

    // Get visible bounds to handle pages with offset crop coordinates (e.g. scanned sheets)
    let bounds = { x: 0, y: 0, width: page.getWidth(), height: page.getHeight() }
    try {
      const crop = page.getCropBox()
      if (crop) {
        bounds = { x: crop.x, y: crop.y, width: crop.width, height: crop.height }
      }
    } catch (e) {
      console.warn("Could not get crop box, using page dimensions", e)
    }

    const { x: ox, y: oy, width, height } = bounds
    const currentNumber = firstNum + (pageNum - fromPg)
    const displayText = customTxt 
      ? customTxt.replace(/{page}/g, String(currentNumber)).replace(/{total}/g, String(pages.length))
      : `${currentNumber}`

    // Calculate rotation-independent visual coordinates
    const rotation = page.getRotation().angle // 0, 90, 180, 270
    const isRotated = rotation === 90 || rotation === 270
    const vWidth = isRotated ? height : width
    const vHeight = isRotated ? width : height

    let vx = vWidth / 2
    let vy = margin

    // Approximate width of drawn text (Helvetica width ratio is ~0.6 of font size)
    const textWidth = displayText.length * fontSize * 0.6

    if (position.includes("left")) {
      vx = margin
    } else if (position.includes("right")) {
      vx = vWidth - margin - textWidth
    } else if (position.includes("center")) {
      vx = vWidth / 2 - (textWidth / 2)
    }

    if (position.includes("top")) {
      vy = vHeight - margin - fontSize
    } else if (position.includes("bottom")) {
      vy = margin
    }

    if (mode === "facing" && pageNum % 2 === 0) {
      if (position.includes("left")) {
        vx = vWidth - margin - textWidth
      } else if (position.includes("right")) {
        vx = margin
      }
    }

    // Map visual coordinates (vx, vy) back to unrotated coordinates (px, py)
    let px = 0
    let py = 0

    if (rotation === 0) {
      px = vx
      py = vy
    } else if (rotation === 90) {
      px = width - vy
      py = vx
    } else if (rotation === 180) {
      px = width - vx
      py = height - vy
    } else if (rotation === 270) {
      px = vy
      py = height - vx
    }

    // Offset coordinates by visible origin (ox, oy)
    const drawX = ox + px
    const drawY = oy + py

    page.drawText(displayText, { 
      x: drawX, 
      y: drawY, 
      size: fontSize, 
      font: font,
      color: rgb(rgbColor.r, rgbColor.g, rgbColor.b),
      rotate: degrees(-rotation)
    })
  })

  const bytes = await doc.save()
  const base  = files[0].name.replace(/\.[^.]+$/, "")
  return { blob: new Blob([bytes as any], { type: "application/pdf" }), filename: `${base}_numbered.pdf` }
}

export interface WatermarkOptions {
  text?: string
  fontFamily?: string
  fontSize?: number
  isBold?: boolean
  isItalic?: boolean
  isUnderline?: boolean
  color?: string
  position?: "top-left" | "top-center" | "top-right" | "middle-left" | "middle-center" | "middle-right" | "bottom-left" | "bottom-center" | "bottom-right"
  isMosaic?: boolean
  transparency?: number
  rotation?: number
  fromPage?: number
  toPage?: number
  layer?: "over" | "below"
}

export async function addWatermark(files: File[], options?: WatermarkOptions): Promise<ConversionResult> {
  const buf = await readFileAsArrayBuffer(files[0])
  const doc = await loadPdfDocument(buf, files[0].name)
  const pages = doc.getPages()

  const text = options?.text ?? "WATERMARK"
  const fontFam = options?.fontFamily ?? "helvetica"
  const fontSize = Number(options?.fontSize ?? 36)
  const isBold = options?.isBold ?? false
  const isItalic = options?.isItalic ?? false
  const colorHex = options?.color ?? "#ef4444"
  const rgbColor = hexToRgb(colorHex)
  const position = options?.position ?? "middle-center"
  const isMosaic = options?.isMosaic ?? false
  const transparency = Number(options?.transparency ?? 0.5)
  const rotationAngle = Number(options?.rotation ?? 45)
  const fromPg = Number(options?.fromPage ?? 1)
  const toPg = Number(options?.toPage ?? pages.length)

  // Select font variant
  let fontName = StandardFonts.Helvetica
  if (fontFam === "times") {
    if (isBold && isItalic) fontName = StandardFonts.TimesRomanBoldItalic
    else if (isBold) fontName = StandardFonts.TimesRomanBold
    else if (isItalic) fontName = StandardFonts.TimesRomanItalic
    else fontName = StandardFonts.TimesRoman
  } else if (fontFam === "courier") {
    if (isBold && isItalic) fontName = StandardFonts.CourierBoldOblique
    else if (isBold) fontName = StandardFonts.CourierBold
    else if (isItalic) fontName = StandardFonts.CourierOblique
    else fontName = StandardFonts.Courier
  } else {
    if (isBold && isItalic) fontName = StandardFonts.HelveticaBoldOblique
    else if (isBold) fontName = StandardFonts.HelveticaBold
    else if (isItalic) fontName = StandardFonts.HelveticaOblique
  }

  const font = await doc.embedFont(fontName)
  const margin = 36

  pages.forEach((page, idx) => {
    const pageNum = idx + 1
    if (pageNum < fromPg || pageNum > toPg) return

    // Get visible bounds
    let bounds = { x: 0, y: 0, width: page.getWidth(), height: page.getHeight() }
    try {
      const crop = page.getCropBox()
      if (crop) {
        bounds = { x: crop.x, y: crop.y, width: crop.width, height: crop.height }
      }
    } catch (e) {
      console.warn("Could not get crop box, using page dimensions", e)
    }

    const { x: ox, y: oy, width, height } = bounds
    const rotation = page.getRotation().angle
    const isRotated = rotation === 90 || rotation === 270
    const vWidth = isRotated ? height : width
    const vHeight = isRotated ? width : height

    // Use font metrics for accurate text width
    const textWidth = font.widthOfTextAtSize(text, fontSize)

    if (isMosaic) {
      // 3 rows × 2 columns, evenly spaced across the visible area
      const rows = 3
      const cols = 2
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          // Center each watermark in its grid cell
          const cellW = vWidth / cols
          const cellH = vHeight / rows
          const vx = cellW * c + (cellW / 2) - (textWidth / 2)
          const vy = cellH * r + (cellH / 2) - (fontSize / 2)

          // Map visual coordinates back to unrotated page coordinates
          let px = 0
          let py = 0
          if (rotation === 0) {
            px = vx
            py = vy
          } else if (rotation === 90) {
            px = width - vy - fontSize
            py = vx
          } else if (rotation === 180) {
            px = width - vx - textWidth
            py = height - vy - fontSize
          } else if (rotation === 270) {
            px = vy
            py = height - vx - textWidth
          }

          page.drawText(text, {
            x: ox + px,
            y: oy + py,
            size: fontSize,
            font: font,
            color: rgb(rgbColor.r, rgbColor.g, rgbColor.b),
            opacity: 1 - transparency,
            rotate: degrees(rotationAngle - rotation)
          })
        }
      }
    } else {
      let vx = vWidth / 2 - (textWidth / 2)
      let vy = vHeight / 2 - (fontSize / 2)

      if (position.includes("left")) {
        vx = margin
      } else if (position.includes("right")) {
        vx = vWidth - margin - textWidth
      } else if (position.includes("center")) {
        vx = vWidth / 2 - (textWidth / 2)
      }

      if (position.includes("top")) {
        vy = vHeight - margin - fontSize
      } else if (position.includes("bottom")) {
        vy = margin
      } else if (position.includes("middle")) {
        vy = vHeight / 2 - (fontSize / 2)
      }

      // Map visual coordinates back to unrotated page coordinates
      let px = 0
      let py = 0
      if (rotation === 0) {
        px = vx
        py = vy
      } else if (rotation === 90) {
        px = width - vy - fontSize
        py = vx
      } else if (rotation === 180) {
        px = width - vx - textWidth
        py = height - vy - fontSize
      } else if (rotation === 270) {
        px = vy
        py = height - vx - textWidth
      }

      page.drawText(text, {
        x: ox + px,
        y: oy + py,
        size: fontSize,
        font: font,
        color: rgb(rgbColor.r, rgbColor.g, rgbColor.b),
        opacity: 1 - transparency,
        rotate: degrees(rotationAngle - rotation)
      })
    }
  })

  const bytes = await doc.save()
  const base  = files[0].name.replace(/\.[^.]+$/, "")
  return { blob: new Blob([bytes as any], { type: "application/pdf" }), filename: `${base}_watermarked.pdf` }
}

// ─── Crop PDF ────────────────────────────────────────────────────────────────

export interface CropOptions {
  /** Per-page crop rectangles as percentages (0-1) of page dimensions. Key = 1-indexed page number */
  cropBoxes: Record<number, { x: number; y: number; w: number; h: number }>
  /** If true, apply the cropBox from the current page to ALL pages */
  applyToAll: boolean
  /** Which page's crop to use when applyToAll is true */
  referencePage: number
}

export async function cropPdf(files: File[], options?: CropOptions): Promise<ConversionResult> {
  const buf = await readFileAsArrayBuffer(files[0])
  const doc = await loadPdfDocument(buf, files[0].name)
  const pages = doc.getPages()

  if (!options || Object.keys(options.cropBoxes).length === 0) {
    // No crop region selected — return as-is
    const bytes = await doc.save()
    const base = files[0].name.replace(/\.[^.]+$/, "")
    return { blob: new Blob([bytes as any], { type: "application/pdf" }), filename: `${base}_cropped.pdf` }
  }

  const { cropBoxes, applyToAll, referencePage } = options

  // Get the reference crop (used when applyToAll is true)
  const refCrop = cropBoxes[referencePage] || Object.values(cropBoxes)[0]

  pages.forEach((page, idx) => {
    const pageNum = idx + 1
    const crop = applyToAll ? refCrop : cropBoxes[pageNum]
    if (!crop) return

    // Get current page dimensions from MediaBox
    const mediaBox = page.getMediaBox()
    const pageW = mediaBox.width
    const pageH = mediaBox.height

    // Convert percentage-based crop rect to PDF points
    // crop.x/y are from top-left in visual space, PDF origin is bottom-left
    const cropX = mediaBox.x + crop.x * pageW
    const cropY = mediaBox.y + (1 - crop.y - crop.h) * pageH  // flip Y axis
    const cropW = crop.w * pageW
    const cropH = crop.h * pageH

    // Set both CropBox and MediaBox to the selected region
    page.setCropBox(cropX, cropY, cropW, cropH)
    page.setMediaBox(cropX, cropY, cropW, cropH)
  })

  const bytes = await doc.save()
  const base = files[0].name.replace(/\.[^.]+$/, "")
  return { blob: new Blob([bytes as any], { type: "application/pdf" }), filename: `${base}_cropped.pdf` }
}

export async function extractPages(
  files: File[], 
  options?: { pages?: number[] | string; includeOriginal?: boolean }
): Promise<ConversionResult[]> {
  const buf = await readFileAsArrayBuffer(files[0])
  const src = await loadPdfDocument(buf, files[0].name)
  const base = files[0].name.replace(/\.[^.]+$/, "")
  const results: ConversionResult[] = []
  
  // Parse page specification
  let pageIndices: number[] = []
  if (options?.pages) {
    if (Array.isArray(options.pages)) {
      // Array of 1-indexed page numbers
      pageIndices = options.pages.map(p => p - 1).filter(p => p >= 0 && p < src.getPageCount())
    } else if (typeof options.pages === 'string') {
      // Range string like "1,3,5-8,10"
      pageIndices = parsePageRange(options.pages, src.getPageCount())
    }
  } else {
    // Default: extract all pages
    pageIndices = Array.from({ length: src.getPageCount() }, (_, i) => i)
  }
  
  // If includeOriginal is true, return the whole PDF with only selected pages
  if (options?.includeOriginal) {
    const out = await PDFDocument.create()
    const copiedPages = await out.copyPages(src, pageIndices)
    copiedPages.forEach(page => out.addPage(page))
    const bytes = await out.save()
    results.push({ 
      blob: new Blob([bytes as any], { type: "application/pdf" }), 
      filename: `${base}_extracted.pdf` 
    })
  } else {
    // Create separate PDF for each page
    for (const pageIndex of pageIndices) {
      const out = await PDFDocument.create()
      const [page] = await out.copyPages(src, [pageIndex])
      out.addPage(page)
      const bytes = await out.save()
      results.push({ 
        blob: new Blob([bytes as any], { type: "application/pdf" }), 
        filename: `${base}_page${pageIndex + 1}.pdf` 
      })
    }
  }
  
  return results
}

function parsePageRange(rangeStr: string, totalPages: number): number[] {
  const indices: number[] = []
  const parts = rangeStr.split(',')
  
  for (const part of parts) {
    const trimmed = part.trim()
    if (trimmed.includes('-')) {
      const [start, end] = trimmed.split('-').map(n => parseInt(n.trim(), 10))
      if (!isNaN(start) && !isNaN(end)) {
        for (let i = start; i <= Math.min(end, totalPages); i++) {
          if (i >= 1) indices.push(i - 1)
        }
      }
    } else {
      const num = parseInt(trimmed, 10)
      if (!isNaN(num) && num >= 1 && num <= totalPages) {
        indices.push(num - 1)
      }
    }
  }
  
  return [...new Set(indices)].sort((a, b) => a - b)
}

export async function removePages(
  files: File[], 
  options?: { pages?: number[] | string }
): Promise<ConversionResult> {
  const buf = await readFileAsArrayBuffer(files[0])
  const doc = await loadPdfDocument(buf, files[0].name)
  const totalPages = doc.getPageCount()
  
  let pagesToRemove: number[] = []
  if (options?.pages) {
    if (Array.isArray(options.pages)) {
      // Array of 1-indexed page numbers to remove
      pagesToRemove = options.pages.map(p => p - 1).filter(p => p >= 0 && p < totalPages)
    } else if (typeof options.pages === 'string') {
      // Range string like "1,3,5-8,10"
      pagesToRemove = parsePageRange(options.pages, totalPages)
    }
  } else {
    // Default: remove last page (backward compatibility)
    if (totalPages > 1) {
      pagesToRemove = [totalPages - 1]
    }
  }
  
  // Remove pages in reverse order to maintain correct indices
  const sortedPages = [...new Set(pagesToRemove)].sort((a, b) => b - a)
  for (const pageIndex of sortedPages) {
    if (pageIndex >= 0 && pageIndex < doc.getPageCount()) {
      doc.removePage(pageIndex)
    }
  }
  
  const bytes = await doc.save()
  const base = files[0].name.replace(/\.[^.]+$/, "")
  return { blob: new Blob([bytes as any], { type: "application/pdf" }), filename: `${base}_edited.pdf` }
}

export async function repairPdf(files: File[]): Promise<ConversionResult> {
  const buf = await readFileAsArrayBuffer(files[0])
  
  try {
    // Try to load with strict validation
    const doc = await PDFDocument.load(buf, { 
      updateMetadata: false,
      ignoreEncryption: true 
    })
    
    // Attempt to repair by re-saving with object streams
    const bytes = await doc.save({ 
      useObjectStreams: true,
      addDefaultPage: false,
      objectsPerTick: 50 
    })
    
    // Verify the repaired PDF is valid
    const repairedDoc = await PDFDocument.load(bytes)
    const pageCount = repairedDoc.getPageCount()
    
    if (pageCount === 0) {
      throw new Error('Repaired PDF has no pages')
    }
    
    const base = files[0].name.replace(/\.[^.]+$/, "")
    return { 
      blob: new Blob([bytes as any], { type: "application/pdf" }), 
      filename: `${base}_repaired.pdf` 
    }
  } catch (error) {
    // If repair fails, try to extract what we can
    console.warn('PDF repair attempt failed, trying alternative approach:', error)
    
    // Alternative: try loading with different options
    let doc
    try {
      doc = await PDFDocument.load(buf, { ignoreEncryption: true })
    } catch {
      throw new Error(
        `Could not repair this PDF (${files[0].name}): the file appears to be corrupt or damaged beyond repair.`,
      )
    }
    const bytes = await doc.save()
    const base = files[0].name.replace(/\.[^.]+$/, "")
    return { 
      blob: new Blob([bytes as any], { type: "application/pdf" }), 
      filename: `${base}_repaired.pdf` 
    }
  }
}

export async function ocrPdf(files: File[]): Promise<ConversionResult> {
  if (!files || files.length === 0) {
    throw new Error("OCR failed: no file selected")
  }
  const buf = await readFileAsArrayBuffer(files[0])

  // Render the actual pages with pdf.js (already used across the
  // app) and OCR those renders with tesseract.js. Worker, WASM
  // core and English traineddata are all bundled locally — the
  // tesseract.js defaults load them from a CDN, which fails
  // offline and leaks document processing to a third party.
  let pdf
  try {
    const { pdfjsLib } = await import("./pdfjs")
    pdf = await pdfjsLib.getDocument({ data: new Uint8Array(buf) }).promise
  } catch (err) {
    const message = err instanceof Error ? err.message : "unknown error"
    throw new Error(
      /password/i.test(message)
        ? "OCR failed: this PDF is password-protected. Unlock it first, then run OCR."
        : `OCR failed: could not open this PDF (${message})`,
    )
  }

  const [{ createWorker }, workerModule, coreModule] = await Promise.all([
    import("tesseract.js"),
    import("tesseract.js/dist/worker.min.js?url"),
    import("tesseract.js-core/tesseract-core-lstm.wasm.js?url"),
  ])

  let worker
  try {
    worker = await createWorker("eng", 1 /* LSTM only */, {
      workerPath: workerModule.default,
      corePath: coreModule.default,
      langPath: `${import.meta.env.BASE_URL}tesseract`,
      workerBlobURL: false,
      gzip: true,
    })
  } catch (err) {
    await (pdf as { destroy?: () => Promise<void> }).destroy?.()
    const message = err instanceof Error ? err.message : "unknown error"
    throw new Error(`OCR failed: could not start the OCR engine (${message})`)
  }

  try {
    const newDoc = await PDFDocument.create()
    const font = await newDoc.embedFont(StandardFonts.Helvetica)
    let recognizedWords = 0

    for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
      const page = await pdf.getPage(pageNum)
      const baseViewport = page.getViewport({ scale: 1 })
      // ~216 DPI for A4: a good accuracy/speed balance for OCR.
      const scale = Math.min(3, Math.max(1.5, 1800 / baseViewport.width))
      const viewport = page.getViewport({ scale })
      const canvas = document.createElement("canvas")
      canvas.width = Math.floor(viewport.width)
      canvas.height = Math.floor(viewport.height)
      const ctx = canvas.getContext("2d")
      if (!ctx) throw new Error("OCR failed: canvas unavailable")
      ctx.fillStyle = "white"
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      await page.render({
        canvasContext: ctx,
        viewport,
        canvas,
      } as never).promise

      let data
      try {
        ;({ data } = await worker.recognize(canvas, {}, { text: true, blocks: true }))
      } catch (err) {
        const message = err instanceof Error ? err.message : "unknown error"
        throw new Error(`OCR failed on page ${pageNum}: ${message}`)
      }

      // Searchable output: the rendered page as an image with the
      // recognized words as an invisible text layer at their
      // original positions.
      const jpeg = await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error("OCR failed: page render"))),
          "image/jpeg",
          0.87,
        ),
      )
      const image = await newDoc.embedJpg(
        new Uint8Array(await jpeg.arrayBuffer()),
      )
      const outPage = newDoc.addPage([baseViewport.width, baseViewport.height])
      outPage.drawImage(image, {
        x: 0,
        y: 0,
        width: baseViewport.width,
        height: baseViewport.height,
      })

      for (const block of data.blocks ?? []) {
        for (const paragraph of block.paragraphs) {
          for (const line of paragraph.lines) {
            for (const word of line.words) {
              if (word.confidence < 20) continue
              const text = word.text.replace(/[^\x20-\x7e\xa0-\xff]/g, "")
              if (!text.trim()) continue
              recognizedWords++
              const height = (word.bbox.y1 - word.bbox.y0) / scale
              try {
                outPage.drawText(text, {
                  x: word.bbox.x0 / scale,
                  y: baseViewport.height - word.bbox.y1 / scale,
                  size: Math.max(4, height * 0.9),
                  font,
                  opacity: 0,
                })
              } catch {
                // Skip a word pdf-lib cannot encode.
              }
            }
          }
        }
      }
    }

    if (recognizedWords === 0) {
      throw new Error(
        "OCR found no readable text in this PDF. The pages may be blank or the scan quality too low.",
      )
    }

    const bytes = await newDoc.save()
    const base = files[0].name.replace(/\.[^.]+$/, "")
    return {
      blob: new Blob([bytes as BlobPart], { type: "application/pdf" }),
      filename: `${base}_ocr.pdf`,
    }
  } finally {
    await worker.terminate().catch(() => {})
    await (pdf as { destroy?: () => Promise<void> }).destroy?.().catch(() => {})
  }
}

export interface RedactArea {
  x: number
  y: number
  width: number
  height: number
  pageIndex: number
}

/**
 * Genuine redaction. Drawing a black box over text leaves the text
 * extractable, so every page that contains a redaction is rasterized
 * (rendered to an image, boxes burned in) and rebuilt as an image
 * page with no text layer, annotations or form fields. Pages without
 * redactions are copied as-is (annotations stripped in search mode,
 * so the searched text cannot hide in a link/form annotation).
 * Metadata is not carried over. Nothing-to-redact and no-match are
 * honest errors, never a fake "redacted" copy of the original.
 */
export async function redactPdf(
  files: File[],
  options?: {
    redactAreas?: RedactArea[];
    searchText?: string;
    redactColor?: string;
  }
): Promise<ConversionResult> {
  if (!files || files.length === 0) {
    throw new Error("Redaction failed: no file selected")
  }
  const searchText = options?.searchText?.trim() ?? ""
  const areas = (options?.redactAreas ?? []).filter(
    (a) => a.width > 0 && a.height > 0 && a.pageIndex >= 0,
  )
  if (!searchText && areas.length === 0) {
    throw new Error(
      "Enter the text to redact first — nothing was redacted.",
    )
  }

  const buf = await readFileAsArrayBuffer(files[0])
  // Validate with pdf-lib first for a clear corrupt/encrypted error.
  const srcDoc = await loadPdfDocument(buf, files[0].name)
  const pageCount = srcDoc.getPageCount()

  let pdfjsLib
  try {
    ;({ pdfjsLib } = await import("./pdfjs"))
  } catch {
    throw new Error("Redaction failed: the PDF engine could not be loaded.")
  }
  let pdf
  try {
    pdf = await pdfjsLib.getDocument({ data: new Uint8Array(buf) }).promise
  } catch (err) {
    const message = err instanceof Error ? err.message : "unknown error"
    throw new Error(
      /password/i.test(message)
        ? "Redaction failed: this PDF is password-protected. Unlock it first, then redact."
        : `Could not open this PDF (${files[0].name}): the file appears to be corrupt or damaged, or it is not a valid PDF.`,
    )
  }

  try {
    // pageIndex -> redaction rectangles in PDF coordinates (bottom-origin)
    const rectsByPage = new Map<number, RedactArea[]>()
    const addRect = (r: RedactArea) => {
      const list = rectsByPage.get(r.pageIndex) ?? []
      list.push(r)
      rectsByPage.set(r.pageIndex, list)
    }
    for (const area of areas) {
      if (area.pageIndex < pageCount) addRect(area)
    }

    let matchCount = 0
    if (searchText) {
      const needle = searchText.toLowerCase()
      for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
        const page = await pdf.getPage(pageNum)
        const content = await page.getTextContent()
        const items = content.items
          .filter((i): i is typeof i & { str: string } => "str" in i)
          .map((i) => {
            const it = i as unknown as {
              str: string
              transform: number[]
              width: number
              height: number
            }
            return {
              text: it.str,
              x: it.transform[4],
              y: it.transform[5],
              width: it.width,
              fontSize: Math.abs(it.transform[3]) || it.height || 12,
            }
          })
        // Search across items on the page (a phrase may be split
        // into several text items), mapping match offsets back to
        // per-item rectangles.
        let haystack = ""
        const spans: { start: number; end: number; item: (typeof items)[number] }[] = []
        for (const item of items) {
          if (haystack && !haystack.endsWith(" ")) haystack += " "
          const start = haystack.length
          haystack += item.text
          spans.push({ start, end: haystack.length, item })
        }
        const lower = haystack.toLowerCase()
        let from = 0
        for (;;) {
          const idx = lower.indexOf(needle, from)
          if (idx === -1) break
          matchCount++
          const matchEnd = idx + needle.length
          for (const span of spans) {
            if (span.end <= idx || span.start >= matchEnd) continue
            const item = span.item
            const len = Math.max(item.text.length, 1)
            const charW = item.width / len
            const localStart = Math.max(idx, span.start) - span.start
            const localEnd = Math.min(matchEnd, span.end) - span.start
            addRect({
              x: item.x + localStart * charW - 2,
              y: item.y - item.fontSize * 0.3,
              width: Math.max((localEnd - localStart) * charW, charW) + 4,
              height: item.fontSize * 1.45,
              pageIndex: pageNum - 1,
            })
          }
          from = matchEnd
        }
      }
      if (matchCount === 0) {
        throw new Error(
          `No matches for "${searchText}" were found in this PDF — nothing was redacted. Check the spelling and try again.`,
        )
      }
    }

    if (rectsByPage.size === 0) {
      throw new Error("Nothing to redact — no valid redaction areas were given.")
    }

    const redactColor = options?.redactColor || "#000000"
    const outDoc = await PDFDocument.create()

    for (let pageIndex = 0; pageIndex < pageCount; pageIndex++) {
      const rects = rectsByPage.get(pageIndex)
      if (!rects || rects.length === 0) {
        const [copied] = await outDoc.copyPages(srcDoc, [pageIndex])
        if (searchText) {
          // Searched text must not survive in annotations/widgets.
          copied.node.delete(PDFName.of("Annots"))
        }
        outDoc.addPage(copied)
        continue
      }

      // Rasterize the affected page so no underlying text remains.
      const page = await pdf.getPage(pageIndex + 1)
      const baseViewport = page.getViewport({ scale: 1 })
      const scale = Math.min(3, Math.max(2, 1800 / baseViewport.width))
      const viewport = page.getViewport({ scale })
      const canvas = document.createElement("canvas")
      canvas.width = Math.floor(viewport.width)
      canvas.height = Math.floor(viewport.height)
      const ctx = canvas.getContext("2d")
      if (!ctx) throw new Error("Redaction failed: canvas unavailable")
      ctx.fillStyle = "white"
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      await page.render({ canvasContext: ctx, viewport, canvas } as never).promise

      ctx.fillStyle = redactColor
      for (const rect of rects) {
        const [x1, y1] = viewport.convertToViewportPoint(rect.x, rect.y + rect.height)
        const [x2, y2] = viewport.convertToViewportPoint(rect.x + rect.width, rect.y)
        ctx.fillRect(
          Math.min(x1, x2),
          Math.min(y1, y2),
          Math.abs(x2 - x1),
          Math.abs(y2 - y1),
        )
      }

      const jpeg = await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error("Redaction failed: page render"))),
          "image/jpeg",
          0.92,
        ),
      )
      const image = await outDoc.embedJpg(new Uint8Array(await jpeg.arrayBuffer()))
      const outPage = outDoc.addPage([baseViewport.width, baseViewport.height])
      outPage.drawImage(image, {
        x: 0,
        y: 0,
        width: baseViewport.width,
        height: baseViewport.height,
      })
    }

    const bytes = await outDoc.save()
    const base = files[0].name.replace(/\.[^.]+$/, "")
    return {
      blob: new Blob([bytes as BlobPart], { type: "application/pdf" }),
      filename: `${base}_redacted.pdf`,
    }
  } finally {
    await (pdf as { destroy?: () => Promise<void> }).destroy?.().catch(() => {})
  }
}

export function generatePdfFromText(
  title: string,
  content: string,
  font: string,
  fontSize: number,
  bold: boolean,
  italic: boolean,
  underline: boolean,
  align: "left" | "center" | "right",
  color: string,
  margin: number,
  lineSpacing: number,
  charSpacing: number,
  wordSpacing: number
): ConversionResult {
  const doc = new jsPDF({ unit: "mm", format: "a4" })
  const pageW = doc.internal.pageSize.getWidth()
  const pageH = doc.internal.pageSize.getHeight()
  
  const maxW = pageW - margin * 2

  // Determine jsPDF built-in font family
  let pdfFont = "helvetica"
  const fontLower = font.toLowerCase()
  if (
    fontLower.includes("times") || 
    fontLower.includes("georgia") || 
    fontLower.includes("garamond") || 
    fontLower.includes("baskerville") || 
    fontLower.includes("bookman") || 
    fontLower.includes("serif")
  ) {
    pdfFont = "times"
  } else if (
    fontLower.includes("courier") || 
    fontLower.includes("mono") || 
    fontLower.includes("consolas") || 
    fontLower.includes("monaco")
  ) {
    pdfFont = "courier"
  }

  // Determine text style
  let style = "normal"
  if (bold && italic) style = "bolditalic"
  else if (bold) style = "bold"
  else if (italic) style = "italic"

  doc.setFont(pdfFont, style)
  doc.setFontSize(fontSize)

  // Set Character Spacing (Text Space)
  if (typeof doc.setCharSpace === "function") {
    doc.setCharSpace(charSpacing)
  }

  // Parse Hex Color to RGB
  const hex = color.replace("#", "")
  const r = parseInt(hex.substring(0, 2), 16) || 0
  const g = parseInt(hex.substring(2, 4), 16) || 0
  const b = parseInt(hex.substring(4, 6), 16) || 0
  doc.setTextColor(r, g, b)
  
  const contentStartY = margin + 5
  const lines = content.split("\n")
  let y = contentStartY
  
  const baseLineHeight = fontSize * 0.4
  const stepHeight = baseLineHeight * lineSpacing

  // Normal width of a space character in mm
  const spaceWidth = doc.getTextWidth(" ")

  for (const line of lines) {
    const wrapped = doc.splitTextToSize(line || " ", maxW)
    for (const wl of wrapped) {
      if (y + stepHeight > pageH - margin) {
        doc.addPage()
        doc.setFont(pdfFont, style)
        doc.setFontSize(fontSize)
        doc.setTextColor(r, g, b)
        if (typeof doc.setCharSpace === "function") {
          doc.setCharSpace(charSpacing)
        }
        y = margin + 5
      }
      
      const words = wl.split(" ")
      const totalWordsW = words.reduce((acc: number, w: string) => acc + doc.getTextWidth(w), 0)
      const totalSpacesW = (words.length - 1) * (spaceWidth + wordSpacing)
      const totalLineWidth = totalWordsW + totalSpacesW

      let curX = margin
      if (align === "center") {
        curX = (pageW - totalLineWidth) / 2
      } else if (align === "right") {
        curX = pageW - margin - totalLineWidth
      }
      
      // Draw word by word with custom word spacing
      for (let wIndex = 0; wIndex < words.length; wIndex++) {
        const word = words[wIndex]
        doc.text(word, curX, y)
        if (underline) {
          doc.line(curX, y + 0.5, curX + doc.getTextWidth(word), y + 0.5)
        }
        curX += doc.getTextWidth(word)
        if (wIndex < words.length - 1) {
          curX += spaceWidth + wordSpacing
        }
      }

      y += stepHeight
    }
  }

  const blob = doc.output("blob")
  const filename = `${(title || "Untitled").replace(/\s+/g, "_")}.pdf`
  return { blob, filename }
}
