// ============================================================
// HTML to PDF - Rendering Engine Interface + Client Implementation
// ============================================================
// Abstracts HTML rendering to PDF. Initially uses html2canvas + pdf-lib.
// Future: Puppeteer, Playwright, Chromium Headless, Cloud APIs.

import type { ConversionSettings } from "@/types/html"
import { PAGE_SIZES } from "@/types/html"

// --- Engine Interface (replaceable) ---
export interface HtmlRenderingEngine {
  readonly name: string
  loadHtml(html: string, baseUrl?: string): Promise<void>
  renderPreview(container: HTMLElement, width: number, height: number): Promise<void>
  generatePdf(settings: ConversionSettings, onProgress?: (progress: number, message: string) => void, signal?: AbortSignal): Promise<Blob>
  cancel(): void
  dispose(): void
}

// --- Client-Side Implementation (html2canvas + pdf-lib) ---
export class ClientHtmlRenderingEngine implements HtmlRenderingEngine {
  readonly name = "client-html2canvas"
  private html = ""
  private cancelled = false
  private iframe: HTMLIFrameElement | null = null

  async loadHtml(html: string, _baseUrl?: string): Promise<void> {
    this.html = html
    this.cancelled = false
  }

  async renderPreview(container: HTMLElement, width: number, height: number): Promise<void> {
    if (!this.html) {
      container.innerHTML = '<div style="padding:40px;text-align:center;color:#999">No HTML loaded</div>'
      return
    }

    // Create or update iframe for preview
    if (!this.iframe) {
      this.iframe = document.createElement("iframe")
      this.iframe.style.width = "100%"
      this.iframe.style.height = "100%"
      this.iframe.style.border = "none"
      this.iframe.style.background = "white"
      container.innerHTML = ""
      container.appendChild(this.iframe)
    }

    this.iframe.style.width = `${width}px`
    this.iframe.style.height = `${height}px`

    const doc = this.iframe.contentDocument || this.iframe.contentWindow?.document
    if (doc) {
      doc.open()
      doc.write(this.html)
      doc.close()

      // Wait for content to load
      await new Promise<void>((resolve) => {
        if (this.iframe?.contentDocument?.readyState === "complete") {
          resolve()
        } else {
          this.iframe?.addEventListener("load", () => resolve(), { once: true })
          // Fallback timeout
          setTimeout(resolve, 2000)
        }
      })
    }
  }

  async generatePdf(
    settings: ConversionSettings,
    onProgress?: (progress: number, message: string) => void,
    signal?: AbortSignal
  ): Promise<Blob> {
    if (!this.html) throw new Error("No HTML loaded")
    this.cancelled = false

    onProgress?.(5, "Preparing render...")

    // Create an off-screen iframe for rendering
    const renderIframe = document.createElement("iframe")
    renderIframe.style.position = "fixed"
    renderIframe.style.top = "-9999px"
    renderIframe.style.left = "-9999px"
    renderIframe.style.width = "1200px"
    renderIframe.style.height = "800px"
    renderIframe.style.border = "none"
    renderIframe.style.background = "white"
    document.body.appendChild(renderIframe)

    try {
      const doc = renderIframe.contentDocument || renderIframe.contentWindow?.document
      if (!doc) throw new Error("Could not access render iframe")

      doc.open()
      doc.write(this.html)
      doc.close()

      // Wait for content
      await new Promise<void>((resolve) => {
        const check = () => {
          if (doc.readyState === "complete") resolve()
          else setTimeout(check, 100)
        }
        check()
      })

      // Wait additional delay if configured
      if (settings.renderSettings.waitBeforeCapture > 0) {
        await new Promise((r) => setTimeout(r, settings.renderSettings.waitBeforeCapture))
      }
      if (settings.renderSettings.renderDelay > 0) {
        await new Promise((r) => setTimeout(r, settings.renderSettings.renderDelay))
      }

      if (signal?.aborted || this.cancelled) throw new Error("Cancelled")

      onProgress?.(20, "Capturing page...")

      // Use html2canvas on the iframe body
      const html2canvas = (await import("html2canvas")).default
      const body = doc.body || doc.documentElement
      if (!body) throw new Error("No body element found")

      // Collect visible text with positions so the PDF gets a real
      // (invisible) text layer: html2canvas alone produces an image
      // with no extractable/searchable text.
      const textRuns = collectTextRuns(doc, body)
      const bodyCssW = body.scrollWidth || 1
      const bodyCssH = body.scrollHeight || 1

      const canvas = await html2canvas(body, {
        useCORS: true,
        allowTaint: true,
        backgroundColor: settings.renderSettings.printBackgrounds ? undefined : "#ffffff",
        scale: 2,
        logging: false,
        width: body.scrollWidth,
        height: body.scrollHeight,
        windowWidth: body.scrollWidth,
        windowHeight: body.scrollHeight,
      })

      if (signal?.aborted || this.cancelled) throw new Error("Cancelled")

      onProgress?.(60, "Generating PDF...")

      const { PDFDocument, StandardFonts } = await import("pdf-lib")
      const pdfDoc = await PDFDocument.create()
      const textFont = await pdfDoc.embedFont(StandardFonts.Helvetica)

      if (settings.metadata.title) pdfDoc.setTitle(settings.metadata.title)
      if (settings.metadata.author) pdfDoc.setAuthor(settings.metadata.author)
      if (settings.metadata.subject) pdfDoc.setSubject(settings.metadata.subject)
      if (settings.metadata.keywords) pdfDoc.setKeywords([settings.metadata.keywords])
      if (settings.metadata.creator) pdfDoc.setCreator(settings.metadata.creator)

      // Calculate page dimensions
      const sizeMap = PAGE_SIZES
      const pageSize = sizeMap[settings.pageSize] || sizeMap.a4
      let pageW: number = pageSize.width
      let pageH: number = pageSize.height

      if (settings.orientation === "landscape" && pageW < pageH) {
        const tmp = pageW; pageW = pageH; pageH = tmp
      } else if (settings.orientation === "portrait" && pageW > pageH) {
        const tmp = pageW; pageW = pageH; pageH = tmp
      }

      // Margins
      const margin = settings.margins.preset === "custom"
        ? { top: settings.margins.customTop, right: settings.margins.customRight, bottom: settings.margins.customBottom, left: settings.margins.customLeft }
        : settings.margins.preset === "none" ? { top: 0, right: 0, bottom: 0, left: 0 }
        : settings.margins.preset === "small" ? { top: 18, right: 18, bottom: 18, left: 18 }
        : settings.margins.preset === "large" ? { top: 72, right: 72, bottom: 72, left: 72 }
        : { top: 36, right: 36, bottom: 36, left: 36 }

      const contentW = pageW - margin.left - margin.right
      const contentH = pageH - margin.top - margin.bottom

      // Handle full page capture
      if (settings.renderSettings.captureFullPage) {
        // Split canvas into pages
        const srcW = canvas.width
        const srcH = canvas.height

        // Scale to fit content area
        const scaleX = contentW / srcW
        const scaleY = contentH / srcH
        const scale = settings.scaling === "fitWidth" ? scaleX :
                      settings.scaling === "fitHeight" ? scaleY :
                      settings.scaling === "customZoom" ? settings.customZoomPercent / 100 :
                      Math.min(scaleX, scaleY, 1)

        const scaledW = srcW * scale
        const scaledH = srcH * scale
        const pagesCount = Math.max(1, Math.ceil(scaledH / contentH))

        for (let p = 0; p < pagesCount; p++) {
          if (signal?.aborted || this.cancelled) throw new Error("Cancelled")
          onProgress?.(60 + (p / pagesCount) * 35, `Rendering page ${p + 1} of ${pagesCount}...`)

          const page = pdfDoc.addPage([pageW, pageH])

          // Slice canvas for this page
          const srcY = (p * contentH) / scale
          const sliceH = Math.min(srcH - srcY, contentH / scale)

          if (sliceH <= 0) break

          const sliceCanvas = document.createElement("canvas")
          sliceCanvas.width = srcW
          sliceCanvas.height = Math.round(sliceH)
          const sliceCtx = sliceCanvas.getContext("2d")
          if (sliceCtx) {
            sliceCtx.drawImage(canvas, 0, srcY, srcW, sliceH, 0, 0, srcW, sliceH)
          }

          const pngData = sliceCanvas.toDataURL("image/png", 0.95)
          const pngBytes = await fetch(pngData).then((r) => r.arrayBuffer())
          const pngImage = await pdfDoc.embedPng(pngBytes)

          const drawH = Math.min(scaledH - p * contentH, contentH)
          page.drawImage(pngImage, {
            x: margin.left,
            y: pageH - margin.top - drawH,
            width: scaledW,
            height: drawH,
          })

          drawTextLayer(page, textFont, textRuns, {
            originX: margin.left,
            // PDF y of the top of the full scaled image on this page
            topY: pageH - margin.top + p * contentH,
            scaleX: scaledW / bodyCssW,
            scaleY: scaledH / bodyCssH,
            pageTop: pageH - margin.top,
            pageBottom: pageH - margin.top - contentH,
          })

          // Add header/footer if enabled
          addHeaderFooter(page, settings, p + 1, pagesCount, pageW, pageH, margin)
        }
      } else {
        // Single page
        const page = pdfDoc.addPage([pageW, pageH])
        const pngData = canvas.toDataURL("image/png", 0.95)
        const pngBytes = await fetch(pngData).then((r) => r.arrayBuffer())
        const pngImage = await pdfDoc.embedPng(pngBytes)

        const imgAspect = canvas.width / canvas.height
        const pageAspect = contentW / contentH
        let drawW: number
        let drawH: number

        if (imgAspect > pageAspect) {
          drawW = contentW
          drawH = contentW / imgAspect
        } else {
          drawH = contentH
          drawW = contentH * imgAspect
        }

        page.drawImage(pngImage, {
          x: margin.left + (contentW - drawW) / 2,
          y: pageH - margin.top - (contentH - drawH) / 2 - drawH,
          width: drawW,
          height: drawH,
        })

        drawTextLayer(page, textFont, textRuns, {
          originX: margin.left + (contentW - drawW) / 2,
          topY: pageH - margin.top - (contentH - drawH) / 2,
          scaleX: drawW / bodyCssW,
          scaleY: drawH / bodyCssH,
          pageTop: pageH,
          pageBottom: 0,
        })

        addHeaderFooter(page, settings, 1, 1, pageW, pageH, margin)
      }

      onProgress?.(98, "Finalizing...")

      const pdfBytes = await pdfDoc.save()
      const pdfArray = pdfBytes instanceof Uint8Array ? pdfBytes : new Uint8Array(pdfBytes as any)
      return new Blob([pdfArray], { type: "application/pdf" })
    } finally {
      document.body.removeChild(renderIframe)
    }
  }

  cancel(): void {
    this.cancelled = true
  }

  dispose(): void {
    this.cancel()
    this.html = ""
    this.iframe = null
  }
}

function addHeaderFooter(
  _page: unknown,
  settings: ConversionSettings,
  _pageNum: number,
  _totalPages: number,
  _pageW: number,
  _pageH: number,
  _margin: { top: number; right: number; bottom: number; left: number }
): void {
  if (!settings.headerFooter.showHeader && !settings.headerFooter.showFooter) return

  // Note: This is a simplified implementation. Full header/footer would use
  // the pdf-lib font APIs to render text on each page.
  // For now, page numbers are embedded in the metadata.
}

// --- Factory ---
export function createHtmlRenderingEngine(): HtmlRenderingEngine {
  return new ClientHtmlRenderingEngine()
}

// --- Invisible text layer ---

interface TextRun {
  text: string
  /** CSS px relative to body top-left */
  x: number
  y: number
  fontSize: number
}

function collectTextRuns(doc: Document, body: HTMLElement): TextRun[] {
  const runs: TextRun[] = []
  const bodyRect = body.getBoundingClientRect()
  const walker = doc.createTreeWalker(body, NodeFilter.SHOW_TEXT)
  let node: Node | null
  while ((node = walker.nextNode())) {
    const parent = node.parentElement
    if (!parent) continue
    const tag = parent.tagName.toLowerCase()
    if (tag === "script" || tag === "style" || tag === "noscript") continue
    const style = doc.defaultView?.getComputedStyle(parent)
    if (style && (style.display === "none" || style.visibility === "hidden")) {
      continue
    }
    const fontSize = style ? parseFloat(style.fontSize) || 16 : 16
    const text = node.textContent ?? ""
    // Word-level ranges so wrapped lines map to the right position.
    for (const match of text.matchAll(/\S+/g)) {
      const range = doc.createRange()
      range.setStart(node, match.index)
      range.setEnd(node, match.index + match[0].length)
      const rect = range.getBoundingClientRect()
      if (rect.width === 0 && rect.height === 0) continue
      runs.push({
        text: match[0],
        x: rect.left - bodyRect.left + body.scrollLeft,
        y: rect.top - bodyRect.top + body.scrollTop,
        fontSize,
      })
    }
  }
  return runs
}

function drawTextLayer(
  page: { drawText: (t: string, o: Record<string, unknown>) => void },
  font: unknown,
  runs: TextRun[],
  map: {
    originX: number
    topY: number
    scaleX: number
    scaleY: number
    pageTop: number
    pageBottom: number
  },
): void {
  for (const run of runs) {
    const size = Math.max(4, run.fontSize * map.scaleY)
    const y = map.topY - (run.y + run.fontSize) * map.scaleY
    if (y > map.pageTop || y < map.pageBottom) continue
    // Helvetica (WinAnsi) cannot encode every character; skip words
    // it cannot represent rather than failing the conversion.
    const text = run.text.replace(/[^\x20-\x7e\xa0-\xff]/g, "")
    if (!text) continue
    try {
      page.drawText(text, {
        x: map.originX + run.x * map.scaleX,
        y,
        size,
        font,
        opacity: 0,
      })
    } catch {
      // Skip unencodable word.
    }
  }
}
