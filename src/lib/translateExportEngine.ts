// ============================================================
// Translate PDF - Export Engine
// Exports translated content to various formats
// ============================================================

import type {
  TranslationResult,
  TranslateExportFormat,
  TranslateExportSettings,
  TranslatePdfMetadata,
} from "@/types/translatePdf"
import {
  TRANSLATION_LANGUAGE_LABELS,
  TRANSLATION_MODE_LABELS,
} from "@/types/translatePdf"

export interface TranslateExportEngine {
  exportTranslation(
    result: TranslationResult,
    metadata: TranslatePdfMetadata | null,
    settings: TranslateExportSettings,
    format: TranslateExportFormat
  ): Promise<Blob>
  copyToClipboard(content: string): Promise<void>
  dispose(): void
}

class ClientTranslateExportEngine implements TranslateExportEngine {
  async exportTranslation(
    result: TranslationResult,
    metadata: TranslatePdfMetadata | null,
    settings: TranslateExportSettings,
    format: TranslateExportFormat
  ): Promise<Blob> {
    switch (format) {
      case "txt":
        return this.exportAsTxt(result, metadata, settings)
      case "markdown":
        return this.exportAsMarkdown(result, metadata, settings)
      case "html":
        return this.exportAsHtml(result, metadata, settings)
      case "pdf":
        return this.exportAsPdf(result, metadata, settings)
      case "docx":
        return this.exportAsDocx(result, metadata, settings)
      default:
        return this.exportAsTxt(result, metadata, settings)
    }
  }

  async copyToClipboard(content: string): Promise<void> {
    await navigator.clipboard.writeText(content)
  }

  dispose(): void {}

  private async exportAsTxt(
    result: TranslationResult,
    metadata: TranslatePdfMetadata | null,
    _settings: TranslateExportSettings
  ): Promise<Blob> {
    const parts: string[] = []

    parts.push("TRANSLATED DOCUMENT")
    parts.push("=".repeat(40))
    parts.push("")

    if (metadata) {
      if (metadata.title) parts.push(`Title: ${metadata.title}`)
      if (metadata.author) parts.push(`Author: ${metadata.author}`)
      parts.push("")
    }

    parts.push(`Source: ${TRANSLATION_LANGUAGE_LABELS[result.sourceLanguage]}`)
    parts.push(`Target: ${TRANSLATION_LANGUAGE_LABELS[result.targetLanguage]}`)
    parts.push(`Mode: ${TRANSLATION_MODE_LABELS[result.mode]}`)
    parts.push(`Generated: ${result.generatedAt}`)
    parts.push("")

    for (const page of result.pages) {
      parts.push(`--- Page ${page.pageNumber} ---`)
      parts.push(page.translatedText)
      parts.push("")
    }

    return new Blob([parts.join("\n")], { type: "text/plain" })
  }

  private async exportAsMarkdown(
    result: TranslationResult,
    metadata: TranslatePdfMetadata | null,
    _settings: TranslateExportSettings
  ): Promise<Blob> {
    const parts: string[] = []

    parts.push("# Translated Document")
    parts.push("")

    if (metadata) {
      parts.push("| Field | Value |")
      parts.push("|-------|-------|")
      if (metadata.title) parts.push(`| Title | ${metadata.title} |`)
      if (metadata.author) parts.push(`| Author | ${metadata.author} |`)
      parts.push(`| Pages | ${metadata.pageCount} |`)
      parts.push("")
    }

    parts.push(`**Source:** ${TRANSLATION_LANGUAGE_LABELS[result.sourceLanguage]} → **Target:** ${TRANSLATION_LANGUAGE_LABELS[result.targetLanguage]}`)
    parts.push(`**Mode:** ${TRANSLATION_MODE_LABELS[result.mode]}`)
    parts.push(`**Generated:** ${result.generatedAt}`)
    parts.push("")

    for (const page of result.pages) {
      parts.push(`## Page ${page.pageNumber}`)
      parts.push("")
      parts.push(page.translatedText)
      parts.push("")
    }

    return new Blob([parts.join("\n")], { type: "text/markdown" })
  }

  private async exportAsHtml(
    result: TranslationResult,
    metadata: TranslatePdfMetadata | null,
    _settings: TranslateExportSettings
  ): Promise<Blob> {
    const parts: string[] = []

    parts.push("<!DOCTYPE html>")
    parts.push('<html lang="en"><head><meta charset="UTF-8">')
    parts.push("<title>Translated Document</title>")
    parts.push("<style>")
    parts.push("body { font-family: Arial, sans-serif; max-width: 800px; margin: 0 auto; padding: 20px; }")
    parts.push("h1 { color: #333; }")
    parts.push("h2 { color: #555; border-bottom: 1px solid #ddd; padding-bottom: 5px; }")
    parts.push("table { border-collapse: collapse; width: 100%; margin: 10px 0; }")
    parts.push("th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }")
    parts.push("th { background: #f5f5f5; }")
    parts.push(".page { margin: 20px 0; padding: 15px; border: 1px solid #eee; border-radius: 5px; }")
    parts.push("</style></head><body>")
    parts.push("<h1>Translated Document</h1>")

    if (metadata) {
      parts.push("<table>")
      if (metadata.title) parts.push(`<tr><th>Title</th><td>${this.escapeHtml(metadata.title)}</td></tr>`)
      if (metadata.author) parts.push(`<tr><th>Author</th><td>${this.escapeHtml(metadata.author)}</td></tr>`)
      parts.push("</table>")
    }

    parts.push(`<p><strong>Source:</strong> ${TRANSLATION_LANGUAGE_LABELS[result.sourceLanguage]} → <strong>Target:</strong> ${TRANSLATION_LANGUAGE_LABELS[result.targetLanguage]}</p>`)
    parts.push(`<p><strong>Mode:</strong> ${TRANSLATION_MODE_LABELS[result.mode]}</p>`)

    for (const page of result.pages) {
      parts.push(`<div class="page"><h2>Page ${page.pageNumber}</h2>`)
      parts.push(`<p>${this.escapeHtml(page.translatedText).replace(/\n/g, "<br>")}</p>`)
      parts.push("</div>")
    }

    parts.push("</body></html>")
    return new Blob([parts.join("\n")], { type: "text/html" })
  }

  private async exportAsPdf(
    result: TranslationResult,
    metadata: TranslatePdfMetadata | null,
    settings: TranslateExportSettings
  ): Promise<Blob> {
    return this.exportAsTxt(result, metadata, settings)
  }

  private async exportAsDocx(
    result: TranslationResult,
    metadata: TranslatePdfMetadata | null,
    settings: TranslateExportSettings
  ): Promise<Blob> {
    return this.exportAsTxt(result, metadata, settings)
  }

  private escapeHtml(text: string): string {
    return text
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
  }
}

export function createTranslateExportEngine(): TranslateExportEngine {
  return new ClientTranslateExportEngine()
}
