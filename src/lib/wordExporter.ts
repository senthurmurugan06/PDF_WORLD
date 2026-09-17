// ============================================================
// Word Exporter - Pluggable Abstraction
// ============================================================
//
// Interface: WordExporter
// Implementation: DocxWordExporter (client-side via docx package)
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
  EngineMetadata,
} from "@/types/pdfToWord"

// --- Engine Interface ---

export interface WordExporter {
  /** Generate a Word document from analyzed page data */
  generateDocument(
    pages: readonly DocumentAnalysis[],
    metadata: EngineMetadata,
    settings: ConversionSettings,
    fileName: string
  ): Promise<ConversionResult>

  /** Release resources */
  dispose(): void
}

// --- docx Implementation ---

export class DocxWordExporter implements WordExporter {
  async generateDocument(
    pages: readonly DocumentAnalysis[],
    metadata: EngineMetadata,
    settings: ConversionSettings,
    fileName: string
  ): Promise<ConversionResult> {
    const {
      Document: DocxDocument,
      Packer,
      Paragraph,
      TextRun,
      HeadingLevel,
      AlignmentType,
      Table,
      TableRow,
      TableCell,
      WidthType,
      ImageRun,
      BorderStyle,
      ExternalHyperlink,
      PageNumber,
      Header,
      Footer,
    } = await import("docx")

    const children: unknown[] = []
    let totalElements = 0

    for (const page of pages) {
      // Add page break between pages (except first)
      if (page.pageIndex > 0) {
        children.push(new Paragraph({
          children: [],
          pageBreakBefore: true,
        }))
      }

      // Sort elements by vertical position (top to bottom)
      const sortedElements = [...page.elements].sort(
        (a, b) => a.bounds.y - b.bounds.y
      )

      for (const element of sortedElements) {
        const converted = this.convertElement(element, settings, {
          Paragraph,
          TextRun,
          HeadingLevel,
          AlignmentType,
          Table,
          TableRow,
          TableCell,
          WidthType,
          ImageRun,
          BorderStyle,
          ExternalHyperlink,
        })

        if (converted) {
          if (Array.isArray(converted)) {
            children.push(...converted)
          } else {
            children.push(converted)
          }
          totalElements++
        }
      }
    }

    // Build document sections
    const sections: Array<{
      properties: Record<string, unknown>
      headers?: Record<string, unknown>
      footers?: Record<string, unknown>
      children: unknown[]
    }> = []

    const TWIPS_PER_INCH = 1440

    const sectionConfig: Record<string, unknown> = {
      page: {
        size: {
          width: 12240, // Letter width in twips
          height: 15840,
        },
        margin: {
          top: TWIPS_PER_INCH,
          right: TWIPS_PER_INCH,
          bottom: TWIPS_PER_INCH,
          left: TWIPS_PER_INCH,
        },
      },
    }

    // Add headers/footers if preserved
    if (settings.preserveHeadersFooters) {
      sections.push({
        properties: sectionConfig,
        headers: {
          default: new Header({
            children: [
              new Paragraph({
                children: [
                  new TextRun({
                    text: metadata.title || "",
                    size: 18,
                    color: "888888",
                  }),
                ],
                alignment: AlignmentType.RIGHT,
              }),
            ],
          }),
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                children: [
                  new TextRun({
                    children: ["Page ", PageNumber.CURRENT, " of ", PageNumber.TOTAL_PAGES],
                    size: 18,
                    color: "888888",
                  }),
                ],
                alignment: AlignmentType.CENTER,
              }),
            ],
          }),
        },
        children,
      })
    } else {
      sections.push({
        properties: sectionConfig,
        children,
      })
    }

    const doc = new DocxDocument({
      creator: metadata.author || "PDFWorld",
      title: metadata.title || fileName,
      subject: metadata.subject || "",
      keywords: metadata.keywords?.join(", ") || "",
      sections: sections as never,
    })

    const blob = await Packer.toBlob(doc)

    const resultFilename = `${fileName.replace(/\.pdf$/i, "")}.${settings.outputFormat}`

    return {
      blob,
      filename: resultFilename,
      format: settings.outputFormat,
      pageCount: pages.length,
      elementCount: totalElements,
      url: URL.createObjectURL(blob),
    }
  }

  private convertElement(
    element: DetectedElement,
    settings: ConversionSettings,
    docxModules: Record<string, unknown>
  ): unknown | unknown[] | null {
    switch (element.type) {
      case "paragraph":
        return settings.layoutMode === "preserve"
          ? this.convertParagraph(element.data as ParagraphData, docxModules)
          : this.convertTextOnly((element.data as ParagraphData).text, docxModules)

      case "heading":
        return this.convertHeading(element.data as HeadingData, docxModules)

      case "table":
        return settings.preserveTables
          ? this.convertTable(element.data as TableData, docxModules)
          : null

      case "image":
        return settings.preserveImages
          ? this.convertImage(element.data as ImageData, docxModules)
          : null

      case "list":
        return settings.preserveLists
          ? this.convertList(element.data as ListData, docxModules)
          : null

      case "hyperlink":
        return settings.preserveHyperlinks
          ? this.convertHyperlink(element.data as HyperlinkData, docxModules)
          : null

      default:
        return null
    }
  }

  private convertParagraph(data: ParagraphData, modules: Record<string, unknown>): unknown {
    const { Paragraph, TextRun, AlignmentType } = modules
    const ParagraphC = Paragraph as new (options: Record<string, unknown>) => Record<string, unknown>
    const TextRunC = TextRun as new (options: Record<string, unknown>) => Record<string, unknown>
    const AlignmentTypeC = AlignmentType as Record<string, unknown>

    const alignmentMap: Record<string, unknown> = {
      left: AlignmentTypeC.LEFT,
      center: AlignmentTypeC.CENTER,
      right: AlignmentTypeC.RIGHT,
      justify: AlignmentTypeC.JUSTIFIED,
    }

    const runs: Record<string, unknown>[] = []

    // Parse basic formatting from text
    const text = data.text
    if (text.length > 0) {
      runs.push(
        new TextRunC({
          text,
          bold: data.bold,
          italics: data.italic,
          underline: data.underline ? {} : undefined,
          size: Math.round(data.fontSize * 2), // docx uses half-points
          color: data.color?.replace("#", "") || "000000",
        })
      )
    }

    return new ParagraphC({
      children: runs,
      alignment: alignmentMap[data.alignment] || AlignmentTypeC.LEFT,
      spacing: { after: 200 },
    })
  }

  private convertTextOnly(text: string, modules: Record<string, unknown>): unknown {
    const { Paragraph, TextRun } = modules
    const ParagraphC = Paragraph as new (options: Record<string, unknown>) => Record<string, unknown>
    const TextRunC = TextRun as new (options: Record<string, unknown>) => Record<string, unknown>

    return new ParagraphC({
      children: [
        new TextRunC({
          text,
          size: 24,
        }),
      ],
      spacing: { after: 200 },
    })
  }

  private convertHeading(data: HeadingData, modules: Record<string, unknown>): unknown {
    const { Paragraph, TextRun, HeadingLevel } = modules
    const ParagraphC = Paragraph as new (options: Record<string, unknown>) => Record<string, unknown>
    const TextRunC = TextRun as new (options: Record<string, unknown>) => Record<string, unknown>
    const HeadingLevelC = HeadingLevel as Record<string, unknown>

    const headingMap: Record<number, unknown> = {
      1: HeadingLevelC.HEADING_1,
      2: HeadingLevelC.HEADING_2,
      3: HeadingLevelC.HEADING_3,
      4: HeadingLevelC.HEADING_4,
      5: HeadingLevelC.HEADING_5,
      6: HeadingLevelC.HEADING_6,
    }

    return new ParagraphC({
      children: [
        new TextRunC({
          text: data.text,
          bold: data.bold,
          size: Math.round(data.fontSize * 2),
          color: data.color?.replace("#", "") || "000000",
        }),
      ],
      heading: headingMap[data.level] || HeadingLevelC.HEADING_1,
      spacing: { before: 240, after: 120 },
    })
  }

  private convertTable(data: TableData, modules: Record<string, unknown>): unknown {
    const { Table, TableRow, TableCell, WidthType, BorderStyle } = modules
    const TableC = Table as new (options: Record<string, unknown>) => Record<string, unknown>
    const TableRowC = TableRow as new (options: Record<string, unknown>) => Record<string, unknown>
    const TableCellC = TableCell as new (options: Record<string, unknown>) => Record<string, unknown>
    const WidthTypeC = WidthType as Record<string, unknown>
    const BorderStyleC = BorderStyle as Record<string, unknown>

    const borderStyle = {
      style: BorderStyleC.SINGLE,
      size: data.borderWidth || 1,
      color: data.borderColor?.replace("#", "") || "000000",
    }

    const tableRows = data.cells.map((row) =>
      new TableRowC({
        children: row.map((cell) =>
          new TableCellC({
            children: [
              new (modules.Paragraph as new (options: Record<string, unknown>) => Record<string, unknown>)({
                children: [
                  new (modules.TextRun as new (options: Record<string, unknown>) => Record<string, unknown>)({
                    text: cell.text,
                    bold: cell.bold,
                    italics: cell.italic,
                    size: Math.round((cell.fontSize || 12) * 2),
                  }),
                ],
              }),
            ],
            columnSpan: cell.colspan > 1 ? cell.colspan : undefined,
            rowSpan: cell.rowspan > 1 ? cell.rowspan : undefined,
            shading: cell.backgroundColor
              ? { fill: cell.backgroundColor.replace("#", "") }
              : undefined,
          })
        ),
      })
    )

    return new TableC({
      rows: tableRows,
      width: {
        size: 100,
        type: WidthTypeC.PERCENTAGE,
      },
      borders: {
        top: borderStyle,
        bottom: borderStyle,
        left: borderStyle,
        right: borderStyle,
        insideHorizontal: borderStyle,
        insideVertical: borderStyle,
      },
    })
  }

  private convertImage(data: ImageData, modules: Record<string, unknown>): unknown | null {
    if (!data.dataUrl) return null

    const { Paragraph, ImageRun } = modules
    const ParagraphC = Paragraph as new (options: Record<string, unknown>) => Record<string, unknown>
    const ImageRunC = ImageRun as new (options: Record<string, unknown>) => Record<string, unknown>

    try {
      // Convert data URL to buffer
      const base64 = data.dataUrl.split(",")[1]
      const binary = atob(base64)
      const bytes = new Uint8Array(binary.length)
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i)
      }

      return new ParagraphC({
        children: [
          new ImageRunC({
            data: bytes,
            transformation: {
              width: Math.min(data.width, 500),
              height: Math.min(data.height, 500),
            },
          }),
        ],
        alignment: "center" as never,
        spacing: { before: 120, after: 120 },
      })
    } catch {
      return null
    }
  }

  private convertList(data: ListData, modules: Record<string, unknown>): unknown[] {
    const { Paragraph, TextRun } = modules
    const ParagraphC = Paragraph as new (options: Record<string, unknown>) => Record<string, unknown>
    const TextRunC = TextRun as new (options: Record<string, unknown>) => Record<string, unknown>

    const TWIPS_PER_INCH = 1440

    return data.items.map((item, index) => {
      const bullet = data.style === "bullet" ? "\u2022 " : `${index + 1}. `
      return new ParagraphC({
        children: [
          new TextRunC({
            text: bullet + item,
            size: 24,
          }),
        ],
        indent: {
          left: Math.round(0.5 * (data.nestingLevel + 1) * TWIPS_PER_INCH),
        },
        spacing: { after: 100 },
      })
    })
  }

  private convertHyperlink(data: HyperlinkData, modules: Record<string, unknown>): unknown {
    const { Paragraph, ExternalHyperlink, TextRun } = modules
    const ParagraphC = Paragraph as new (options: Record<string, unknown>) => Record<string, unknown>
    const ExternalHyperlinkC = ExternalHyperlink as new (options: Record<string, unknown>) => Record<string, unknown>
    const TextRunC = TextRun as new (options: Record<string, unknown>) => Record<string, unknown>

    const link = data.url.startsWith("mailto:") || data.url.startsWith("http")
      ? data.url
      : `https://${data.url}`

    return new ParagraphC({
      children: [
        new ExternalHyperlinkC({
          children: [
            new TextRunC({
              text: data.text || link,
              style: "Hyperlink",
            }),
          ],
          link,
        }),
      ],
      spacing: { after: 200 },
    })
  }

  dispose(): void {
    // Nothing to clean up for docx
  }
}

// --- Engine Factory ---

export function createWordExporter(): WordExporter {
  return new DocxWordExporter()
}
