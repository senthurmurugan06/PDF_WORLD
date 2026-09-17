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

  async unlockPdf(file: File, _password: string, _options?: { preserveMetadata?: boolean; preserveBookmarks?: boolean; preserveSignatures?: boolean }): Promise<Blob> {
    const { PDFDocument } = await import("pdf-lib")
    const arrayBuffer = await file.arrayBuffer()
    const pdfDoc = await PDFDocument.load(arrayBuffer, { ignoreEncryption: true })
    const pdfBytes = await pdfDoc.save()
    return new Blob([new Uint8Array(pdfBytes)], { type: "application/pdf" })
  }

  async removePermissions(file: File, _password?: string): Promise<Blob> {
    const { PDFDocument } = await import("pdf-lib")
    const arrayBuffer = await file.arrayBuffer()
    const pdfDoc = await PDFDocument.load(arrayBuffer, { ignoreEncryption: true })
    const pdfBytes = await pdfDoc.save()
    return new Blob([new Uint8Array(pdfBytes)], { type: "application/pdf" })
  }
}
