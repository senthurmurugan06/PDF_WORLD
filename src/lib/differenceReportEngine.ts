// ============================================================
// Compare PDF - Difference Report Engine
// ============================================================
//
// Interface: DifferenceReportEngine
// Implementation: ClientDifferenceReportEngine
//
// Generates reports in PDF, HTML, Markdown, and JSON formats.
// ============================================================

import { PDFDocument, rgb, StandardFonts, type PDFFont } from "pdf-lib"
import JSZip from "jszip"
import type {
  ComparisonResult,
  ComparisonDifference,
  CompareExportSettings,
} from "@/types/comparePdf"
import { formatPercentage, formatDifferenceCount } from "@/utils/comparisonUtils"

export interface DifferenceReportEngine {
  generatePdfReport(
    result: ComparisonResult,
    settings: CompareExportSettings
  ): Promise<Blob>
  generateHtmlReport(
    result: ComparisonResult,
    settings: CompareExportSettings
  ): string
  generateMarkdownReport(
    result: ComparisonResult,
    settings: CompareExportSettings
  ): string
  generateJsonReport(
    result: ComparisonResult
  ): string
  generateZipPackage(
    result: ComparisonResult,
    settings: CompareExportSettings
  ): Promise<Blob>
  dispose(): void
}

export class ClientDifferenceReportEngine implements DifferenceReportEngine {
  async generatePdfReport(
    result: ComparisonResult,
    settings: CompareExportSettings
  ): Promise<Blob> {
    const doc = await PDFDocument.create()
    const font = await doc.embedFont(StandardFonts.Helvetica)
    const boldFont = await doc.embedFont(StandardFonts.HelveticaBold)
    const fontSize = 10
    const titleSize = 16

    let page = doc.addPage()
    let y = page.getHeight() - 50

    page.drawText("PDF Comparison Report", {
      x: 50,
      y,
      size: titleSize,
      font: boldFont,
      color: rgb(0, 0, 0),
    })
    y -= 30

    page.drawText(`Generated: ${new Date().toLocaleDateString()}`, {
      x: 50,
      y,
      size: fontSize,
      font,
      color: rgb(0.5, 0.5, 0.5),
    })
    y -= 20

    if (settings.includeSummary) {
      y = this.drawSection(doc, page, y, "Summary", boldFont, font, fontSize, [
        `Original: ${result.originalDocumentInfo.name}`,
        `Revised: ${result.revisedDocumentInfo.name}`,
        `Similarity: ${formatPercentage(result.statistics.similarityPercentage)}`,
        formatDifferenceCount(result.statistics.totalDifferences),
        `Added: ${result.statistics.addedItems}`,
        `Removed: ${result.statistics.removedItems}`,
        `Modified: ${result.statistics.modifiedItems}`,
        `Affected Pages: ${result.statistics.affectedPages.length}`,
      ])
      y -= 10
    }

    if (settings.includeDetails && result.differences.length > 0) {
      const grouped = this.groupByCategory(result.differences)
      const categories = [...grouped.keys()]

      for (const category of categories) {
        const diffs = grouped.get(category) ?? []
        if (diffs.length === 0) continue

        if (y < 100) {
          page = doc.addPage()
          y = page.getHeight() - 50
        }

        y = this.drawSection(doc, page, y, `${category.charAt(0).toUpperCase() + category.slice(1)} Changes (${diffs.length})`, boldFont, font, fontSize, [])

        for (const diff of diffs.slice(0, 50)) {
          if (y < 80) {
            page = doc.addPage()
            y = page.getHeight() - 50
          }

          const color = diff.severity === "added"
            ? rgb(0, 0.5, 0)
            : diff.severity === "removed"
              ? rgb(0.8, 0, 0)
              : rgb(0.8, 0.5, 0)

          const line = `[${diff.severity.toUpperCase()}] Page ${diff.pageNumber}: ${diff.description.slice(0, 80)}`
          page.drawText(line, {
            x: 60,
            y,
            size: fontSize - 1,
            font,
            color,
          })
          y -= 14
        }

        y -= 10
      }
    }

    const pdfBytes = await doc.save()
    return new Blob([new Uint8Array(pdfBytes)], { type: "application/pdf" })
  }

  private drawSection(
    _doc: PDFDocument,
    page: ReturnType<PDFDocument["addPage"]>,
    startY: number,
    title: string,
    boldFont: PDFFont,
    _font: PDFFont,
    fontSize: number,
    items: readonly string[]
  ): number {
    let y = startY
    page.drawText(title, {
      x: 50,
      y,
      size: fontSize + 2,
      font: boldFont,
      color: rgb(0, 0, 0),
    })
    y -= 18

    for (const item of items) {
      page.drawText(item, {
        x: 60,
        y,
        size: fontSize,
        font: _font,
        color: rgb(0.2, 0.2, 0.2),
      })
      y -= 14
    }

    return y
  }

  generateHtmlReport(
    result: ComparisonResult,
    settings: CompareExportSettings
  ): string {
    const stats = result.statistics
    const diffRows = result.differences.map((d) => `
      <tr>
        <td><span class="severity severity-${d.severity}">${d.severity}</span></td>
        <td>${d.category}</td>
        <td>${d.pageNumber}</td>
        <td>${d.description}</td>
      </tr>
    `).join("")

    return `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>PDF Comparison Report</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, sans-serif; max-width: 900px; margin: 0 auto; padding: 20px; }
    h1 { color: #1a1a1a; border-bottom: 2px solid #e5e7eb; padding-bottom: 10px; }
    h2 { color: #374151; margin-top: 30px; }
    .summary { background: #f9fafb; border: 1px solid #e5e7eb; border-radius: 8px; padding: 16px; margin: 16px 0; }
    .summary p { margin: 4px 0; }
    table { width: 100%; border-collapse: collapse; margin: 16px 0; }
    th, td { border: 1px solid #e5e7eb; padding: 8px 12px; text-align: left; }
    th { background: #f3f4f6; font-weight: 600; }
    .severity { padding: 2px 8px; border-radius: 4px; font-size: 12px; font-weight: 600; }
    .severity-added { background: #dcfce7; color: #166534; }
    .severity-removed { background: #fee2e2; color: #991b1b; }
    .severity-modified { background: #fef3c7; color: #92400e; }
    .footer { margin-top: 30px; padding-top: 10px; border-top: 1px solid #e5e7eb; color: #9ca3af; font-size: 12px; }
  </style>
</head>
<body>
  <h1>PDF Comparison Report</h1>
  ${settings.includeSummary ? `
  <div class="summary">
    <p><strong>Original:</strong> ${result.originalDocumentInfo.name}</p>
    <p><strong>Revised:</strong> ${result.revisedDocumentInfo.name}</p>
    <p><strong>Similarity:</strong> ${formatPercentage(stats.similarityPercentage)}</p>
    <p><strong>Total Differences:</strong> ${stats.totalDifferences}</p>
    <p><strong>Added:</strong> ${stats.addedItems} | <strong>Removed:</strong> ${stats.removedItems} | <strong>Modified:</strong> ${stats.modifiedItems}</p>
    <p><strong>Affected Pages:</strong> ${stats.affectedPages.join(", ") || "None"}</p>
  </div>` : ""}
  ${settings.includeDetails ? `
  <h2>Differences (${result.differences.length})</h2>
  <table>
    <thead>
      <tr><th>Severity</th><th>Category</th><th>Page</th><th>Description</th></tr>
    </thead>
    <tbody>${diffRows}</tbody>
  </table>` : ""}
  <div class="footer">Generated by PDFWorld Compare on ${new Date().toLocaleDateString()}</div>
</body>
</html>`
  }

  generateMarkdownReport(
    result: ComparisonResult,
    settings: CompareExportSettings
  ): string {
    const stats = result.statistics
    const lines: string[] = [
      "# PDF Comparison Report",
      "",
      `**Generated:** ${new Date().toLocaleDateString()}`,
      "",
    ]

    if (settings.includeSummary) {
      lines.push(
        "## Summary",
        "",
        `- **Original:** ${result.originalDocumentInfo.name}`,
        `- **Revised:** ${result.revisedDocumentInfo.name}`,
        `- **Similarity:** ${formatPercentage(stats.similarityPercentage)}`,
        `- **Total Differences:** ${stats.totalDifferences}`,
        `- **Added:** ${stats.addedItems}`,
        `- **Removed:** ${stats.removedItems}`,
        `- **Modified:** ${stats.modifiedItems}`,
        `- **Affected Pages:** ${stats.affectedPages.join(", ") || "None"}`,
        "",
      )
    }

    if (settings.includeDetails && result.differences.length > 0) {
      lines.push("## Differences", "")
      lines.push("| Severity | Category | Page | Description |")
      lines.push("|----------|----------|------|-------------|")
      for (const diff of result.differences) {
        lines.push(
          `| ${diff.severity} | ${diff.category} | ${diff.pageNumber} | ${diff.description.slice(0, 100)} |`
        )
      }
      lines.push("")
    }

    lines.push("---", "*Generated by PDFWorld Compare*")
    return lines.join("\n")
  }

  generateJsonReport(result: ComparisonResult): string {
    return JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        original: result.originalDocumentInfo,
        revised: result.revisedDocumentInfo,
        statistics: result.statistics,
        differences: result.differences,
      },
      null,
      2
    )
  }

  async generateZipPackage(
    result: ComparisonResult,
    settings: CompareExportSettings
  ): Promise<Blob> {
    const zip = new JSZip()

    if (settings.format === "pdf") {
      const pdfBlob = await this.generatePdfReport(result, settings)
      zip.file("comparison-report.pdf", pdfBlob)
    } else if (settings.format === "html") {
      const html = this.generateHtmlReport(result, settings)
      zip.file("comparison-report.html", html)
    } else if (settings.format === "markdown") {
      const md = this.generateMarkdownReport(result, settings)
      zip.file("comparison-report.md", md)
    }

    const json = this.generateJsonReport(result)
    zip.file("comparison-data.json", json)

    return zip.generateAsync({ type: "blob" })
  }

  private groupByCategory(
    differences: readonly ComparisonDifference[]
  ): Map<string, readonly ComparisonDifference[]> {
    const grouped = new Map<string, ComparisonDifference[]>()
    for (const diff of differences) {
      const existing = grouped.get(diff.category) ?? []
      existing.push(diff)
      grouped.set(diff.category, existing)
    }
    return grouped
  }

  dispose(): void {}
}

export function createDifferenceReportEngine(): DifferenceReportEngine {
  return new ClientDifferenceReportEngine()
}
