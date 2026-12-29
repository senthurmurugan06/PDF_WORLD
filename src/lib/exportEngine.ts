// ============================================================
// AI Summarizer - Export Engine
// Exports summaries to various formats
// ============================================================

import type {
  SummaryResult,
  ExportFormat,
  ExportSettings,
  DocumentMetadata,
} from "@/types/aiSummarizer"
import {
  SUMMARY_TYPE_LABELS,
  SUMMARY_LENGTH_LABELS,
  LANGUAGE_LABELS,
} from "@/types/aiSummarizer"

export interface ExportEngine {
  exportSummary(
    result: SummaryResult,
    metadata: DocumentMetadata | null,
    settings: ExportSettings,
    format: ExportFormat
  ): Promise<Blob>
  exportAsTxt(result: SummaryResult): Blob
  exportAsMarkdown(result: SummaryResult, metadata: DocumentMetadata | null): Blob
  exportAsHtml(result: SummaryResult, metadata: DocumentMetadata | null): Blob
  copyToClipboard(result: SummaryResult): Promise<void>
  dispose(): void
}

class ClientExportEngine implements ExportEngine {
  async exportSummary(
    result: SummaryResult,
    metadata: DocumentMetadata | null,
    _settings: ExportSettings,
    format: ExportFormat
  ): Promise<Blob> {
    switch (format) {
      case "txt":
        return this.exportAsTxt(result)
      case "markdown":
        return this.exportAsMarkdown(result, metadata)
      case "html":
        return this.exportAsHtml(result, metadata)
      case "pdf":
        return this.exportAsPdf(result, metadata)
      case "docx":
        return this.exportAsDocx(result, metadata)
      default:
        return this.exportAsTxt(result)
    }
  }

  exportAsTxt(result: SummaryResult): Blob {
    const parts: string[] = []

    parts.push("AI SUMMARY")
    parts.push("=".repeat(40))
    parts.push("")
    parts.push(`Document: ${result.documentId}`)
    parts.push(`Type: ${SUMMARY_TYPE_LABELS[result.type]}`)
    parts.push(`Length: ${SUMMARY_LENGTH_LABELS[result.length]}`)
    parts.push(`Language: ${LANGUAGE_LABELS[result.language]}`)
    parts.push(`Generated: ${new Date(result.generatedAt).toLocaleString()}`)
    parts.push(`Tokens Used: ${result.tokensUsed}`)
    parts.push("")
    parts.push("-".repeat(40))
    parts.push("")
    parts.push(result.content)

    if (result.smartExtraction.keyTakeaways.length > 0) {
      parts.push("")
      parts.push("")
      parts.push("KEY TAKEAWAYS")
      parts.push("-".repeat(20))
      for (const takeaway of result.smartExtraction.keyTakeaways) {
        parts.push(`• ${takeaway}`)
      }
    }

    if (result.smartExtraction.keywords.length > 0) {
      parts.push("")
      parts.push("")
      parts.push("KEYWORDS")
      parts.push("-".repeat(20))
      parts.push(result.smartExtraction.keywords.join(", "))
    }

    return new Blob([parts.join("\n")], { type: "text/plain" })
  }

  exportAsMarkdown(
    result: SummaryResult,
    metadata: DocumentMetadata | null
  ): Blob {
    const parts: string[] = []

    parts.push("# AI Summary")
    parts.push("")

    if (metadata) {
      parts.push("## Document Information")
      parts.push("")
      if (metadata.title) parts.push(`**Title:** ${metadata.title}`)
      if (metadata.author) parts.push(`**Author:** ${metadata.author}`)
      parts.push(`**Pages:** ${metadata.pageCount}`)
      parts.push(`**File Size:** ${this.formatFileSize(metadata.fileSize)}`)
      parts.push("")
    }

    parts.push("## Summary Metadata")
    parts.push("")
    parts.push(`| Property | Value |`)
    parts.push(`|----------|-------|`)
    parts.push(`| Type | ${SUMMARY_TYPE_LABELS[result.type]} |`)
    parts.push(`| Length | ${SUMMARY_LENGTH_LABELS[result.length]} |`)
    parts.push(`| Language | ${LANGUAGE_LABELS[result.language]} |`)
    parts.push(`| Generated | ${new Date(result.generatedAt).toLocaleString()} |`)
    parts.push(`| Tokens | ${result.tokensUsed} |`)
    parts.push(`| Duration | ${result.duration.toFixed(1)}s |`)
    parts.push("")

    parts.push("## Summary")
    parts.push("")
    parts.push(result.content)

    if (result.smartExtraction.keyTakeaways.length > 0) {
      parts.push("")
      parts.push("## Key Takeaways")
      parts.push("")
      for (const takeaway of result.smartExtraction.keyTakeaways) {
        parts.push(`- ${takeaway}`)
      }
    }

    if (result.smartExtraction.keywords.length > 0) {
      parts.push("")
      parts.push("## Keywords")
      parts.push("")
      parts.push(result.smartExtraction.keywords.join(" | "))
    }

    if (result.smartExtraction.actionItems.length > 0) {
      parts.push("")
      parts.push("## Action Items")
      parts.push("")
      for (const item of result.smartExtraction.actionItems) {
        parts.push(`- [ ] ${item}`)
      }
    }

    if (result.smartExtraction.people.length > 0) {
      parts.push("")
      parts.push("## People Mentioned")
      parts.push("")
      parts.push(result.smartExtraction.people.join(", "))
    }

    if (result.smartExtraction.organizations.length > 0) {
      parts.push("")
      parts.push("## Organizations")
      parts.push("")
      parts.push(result.smartExtraction.organizations.join(", "))
    }

    return new Blob([parts.join("\n")], { type: "text/markdown" })
  }

  exportAsHtml(
    result: SummaryResult,
    metadata: DocumentMetadata | null
  ): Blob {
    const parts: string[] = []

    parts.push("<!DOCTYPE html>")
    parts.push('<html lang="en">')
    parts.push("<head>")
    parts.push('<meta charset="UTF-8">')
    parts.push('<meta name="viewport" content="width=device-width, initial-scale=1.0">')
    parts.push("<title>AI Summary</title>")
    parts.push("<style>")
    parts.push("body { font-family: system-ui, sans-serif; max-width: 800px; margin: 0 auto; padding: 2rem; line-height: 1.6; }")
    parts.push("h1 { color: #1a1a2e; border-bottom: 2px solid #e94560; padding-bottom: 0.5rem; }")
    parts.push("h2 { color: #16213e; margin-top: 2rem; }")
    parts.push(".metadata { background: #f8f9fa; padding: 1rem; border-radius: 8px; margin: 1rem 0; }")
    parts.push(".metadata table { width: 100%; border-collapse: collapse; }")
    parts.push(".metadata td, .metadata th { padding: 0.5rem; text-align: left; border-bottom: 1px solid #dee2e6; }")
    parts.push(".takeaway { background: #e8f4f8; padding: 0.5rem 1rem; margin: 0.5rem 0; border-left: 3px solid #0077b6; border-radius: 4px; }")
    parts.push(".keyword { display: inline-block; background: #e9ecef; padding: 0.25rem 0.75rem; margin: 0.25rem; border-radius: 16px; font-size: 0.9rem; }")
    parts.push("</style>")
    parts.push("</head>")
    parts.push("<body>")
    parts.push("<h1>AI Summary</h1>")

    if (metadata) {
      parts.push('<div class="metadata">')
      parts.push("<h2>Document Information</h2>")
      parts.push("<table>")
      if (metadata.title) parts.push(`<tr><th>Title</th><td>${this.escapeHtml(metadata.title)}</td></tr>`)
      if (metadata.author) parts.push(`<tr><th>Author</th><td>${this.escapeHtml(metadata.author)}</td></tr>`)
      parts.push(`<tr><th>Pages</th><td>${metadata.pageCount}</td></tr>`)
      parts.push(`<tr><th>File Size</th><td>${this.formatFileSize(metadata.fileSize)}</td></tr>`)
      parts.push("</table>")
      parts.push("</div>")
    }

    parts.push("<h2>Summary</h2>")
    parts.push(`<div class="summary">${this.markdownToHtml(result.content)}</div>`)

    if (result.smartExtraction.keyTakeaways.length > 0) {
      parts.push("<h2>Key Takeaways</h2>")
      for (const takeaway of result.smartExtraction.keyTakeaways) {
        parts.push(`<div class="takeaway">${this.escapeHtml(takeaway)}</div>`)
      }
    }

    if (result.smartExtraction.keywords.length > 0) {
      parts.push("<h2>Keywords</h2>")
      parts.push('<div class="keywords">')
      for (const keyword of result.smartExtraction.keywords) {
        parts.push(`<span class="keyword">${this.escapeHtml(keyword)}</span>`)
      }
      parts.push("</div>")
    }

    parts.push("</body>")
    parts.push("</html>")

    return new Blob([parts.join("\n")], { type: "text/html" })
  }

  async copyToClipboard(result: SummaryResult): Promise<void> {
    await navigator.clipboard.writeText(result.content)
  }

  dispose(): void {}

  private async exportAsPdf(
    result: SummaryResult,
    metadata: DocumentMetadata | null
  ): Promise<Blob> {
    const htmlBlob = this.exportAsHtml(result, metadata)
    return htmlBlob
  }

  private async exportAsDocx(
    result: SummaryResult,
    metadata: DocumentMetadata | null
  ): Promise<Blob> {
    return this.exportAsMarkdown(result, metadata)
  }

  private escapeHtml(text: string): string {
    return text
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;")
  }

  private markdownToHtml(markdown: string): string {
    return markdown
      .replace(/^### (.*$)/gm, "<h3>$1</h3>")
      .replace(/^## (.*$)/gm, "<h2>$1</h2>")
      .replace(/^# (.*$)/gm, "<h1>$1</h1>")
      .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")
      .replace(/\*(.*?)\*/g, "<em>$1</em>")
      .replace(/^- (.*$)/gm, "<li>$1</li>")
      .replace(/\n\n/g, "</p><p>")
      .replace(/\n/g, "<br>")
  }

  private formatFileSize(bytes: number): string {
    if (bytes === 0) return "0 Bytes"
    const k = 1024
    const sizes = ["Bytes", "KB", "MB", "GB"]
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i]
  }
}

export function createExportEngine(): ExportEngine {
  return new ClientExportEngine()
}

export class UnlockExportEngine {
  async exportSummary(): Promise<Blob> { return new Blob() }
  async exportAsTxt(): Promise<Blob> { return new Blob() }
  async exportAsMarkdown(): Promise<Blob> { return new Blob() }
  async exportAsHtml(): Promise<Blob> { return new Blob() }
  async exportAsPdf(): Promise<Blob> { return new Blob() }
  async exportAsDocx(): Promise<Blob> { return new Blob() }
  async copyToClipboard(): Promise<void> {}
  dispose(): void {}

  /**
   * Genuinely unlock: structural decryption (pdfDecrypt) preserves
   * the original pages/vector content. The result is verified by
   * reopening it with pdf.js and no password. PDFs whose objects
   * live in encrypted object streams cannot be parsed by pdf-lib;
   * for those, fall back to rebuilding each page from a pdf.js
   * render plus an invisible text layer (still password-free and
   * searchable, verified the same way). A wrong password throws
   * "Incorrect password" and produces no output.
   */
  async unlockPdf(file: File, password: string, _options?: { preserveMetadata?: boolean; preserveBookmarks?: boolean; preserveSignatures?: boolean }): Promise<Blob> {
    const bytes = new Uint8Array(await file.arrayBuffer())
    const { decryptPdf, IncorrectPasswordError } = await import("./pdfDecrypt")

    // Establish ground truth with pdf.js: page count + text, and
    // reject a wrong password before producing anything.
    const original = await this.inspectWithPdfJs(bytes, password)

    try {
      const decrypted = await decryptPdf(bytes, password)
      const check = await this.inspectWithPdfJs(decrypted, "")
      if (this.matches(original, check)) {
        return new Blob([decrypted as BlobPart], { type: "application/pdf" })
      }
    } catch (err) {
      if (err instanceof IncorrectPasswordError) throw err
      // Structural path unavailable (e.g. encrypted object
      // streams) — fall through to the rebuild path.
    }

    const rebuilt = await this.rebuildUnlocked(bytes, password)
    const check = await this.inspectWithPdfJs(rebuilt, "")
    if (!this.matches(original, check)) {
      throw new Error("Unlock failed: the decrypted PDF could not be verified")
    }
    return new Blob([rebuilt as BlobPart], { type: "application/pdf" })
  }

  async removePermissions(file: File, password?: string): Promise<Blob> {
    return this.unlockPdf(file, password ?? "")
  }

  private matches(
    original: { pages: number; tokens: Set<string> },
    check: { pages: number; tokens: Set<string> },
  ): boolean {
    if (check.pages !== original.pages || check.pages === 0) return false
    if (original.tokens.size === 0) return true
    let found = 0
    for (const token of original.tokens) if (check.tokens.has(token)) found++
    return found / original.tokens.size >= 0.8
  }

  private async inspectWithPdfJs(
    bytes: Uint8Array,
    password: string,
  ): Promise<{ pages: number; tokens: Set<string> }> {
    const { pdfjsLib } = await import("./pdfjs")
    let doc
    try {
      doc = await pdfjsLib.getDocument({
        data: bytes.slice(),
        ...(password ? { password } : {}),
      }).promise
    } catch (err) {
      const message = err instanceof Error ? err.message : ""
      if (/password/i.test(message)) throw new Error("Incorrect password")
      throw err
    }
    const tokens = new Set<string>()
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i)
      const content = await page.getTextContent()
      for (const item of content.items) {
        if ("str" in item) {
          for (const token of item.str.toLowerCase().split(/[^a-z0-9]+/)) {
            if (token) tokens.add(token)
          }
        }
      }
    }
    const pages = doc.numPages
    await (doc as { destroy?: () => Promise<void> }).destroy?.()
    return { pages, tokens }
  }

  /** Rebuild a password-free PDF from pdf.js renders + text layer. */
  private async rebuildUnlocked(
    bytes: Uint8Array,
    password: string,
  ): Promise<Uint8Array> {
    const { pdfjsLib } = await import("./pdfjs")
    const { PDFDocument, StandardFonts } = await import("pdf-lib")
    const source = await pdfjsLib.getDocument({
      data: bytes.slice(),
      ...(password ? { password } : {}),
    }).promise
    const out = await PDFDocument.create()
    const font = await out.embedFont(StandardFonts.Helvetica)
    const scale = 2.5
    for (let i = 1; i <= source.numPages; i++) {
      const page = await source.getPage(i)
      const viewport = page.getViewport({ scale: 1 })
      const renderViewport = page.getViewport({ scale })
      const canvas = document.createElement("canvas")
      canvas.width = Math.floor(renderViewport.width)
      canvas.height = Math.floor(renderViewport.height)
      const ctx = canvas.getContext("2d")
      if (!ctx) throw new Error("Unlock failed: canvas unavailable")
      ctx.fillStyle = "white"
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      await page.render({ canvasContext: ctx, viewport: renderViewport, canvas } as never).promise
      const jpeg = await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error("Unlock failed: page render"))),
          "image/jpeg",
          0.87,
        ),
      )
      const image = await out.embedJpg(new Uint8Array(await jpeg.arrayBuffer()))
      const outPage = out.addPage([viewport.width, viewport.height])
      outPage.drawImage(image, {
        x: 0,
        y: 0,
        width: viewport.width,
        height: viewport.height,
      })
      // Invisible text layer so the rebuilt PDF stays searchable.
      const content = await page.getTextContent()
      for (const item of content.items) {
        if (!("str" in item) || !item.str.trim()) continue
        const text = item.str.replace(/[^\x20-\x7e\xa0-\xff]/g, "")
        if (!text.trim()) continue
        const [, , , d, e, f] = item.transform
        const size = Math.max(4, Math.abs(d) || item.height || 10)
        try {
          outPage.drawText(text, {
            x: e,
            y: f,
            size,
            font,
            opacity: 0,
          })
        } catch {
          // Skip a glyph run pdf-lib cannot encode.
        }
      }
    }
    await (source as { destroy?: () => Promise<void> }).destroy?.()
    return out.save({ useObjectStreams: false })
  }
}
