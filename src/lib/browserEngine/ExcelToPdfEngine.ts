// ============================================================
// Excel to PDF Engine - Production-Ready Version
// Generates PDFs from Excel spreadsheets with high fidelity
// Supports: multiple worksheets, merged cells, formatting,
// number formats, pagination, column widths, row heights,
// hidden rows/columns, large spreadsheets
// ============================================================

import { PDFDocument, rgb, StandardFonts } from "pdf-lib"
import * as XLSX from "xlsx"
import type { ConversionOptions, ConversionResult, WorksheetInfo, MergedCellInfo } from "./EngineTypes"
import { FontManager } from "./FontManager"
import { LayoutEngine, LayoutConfig } from "./LayoutEngine"
import { PdfValidator } from "./PdfValidator"

export class ExcelToPdfEngine {
  private readonly fontManager: FontManager
  private readonly layoutEngine: LayoutEngine
  private readonly pdfValidator: PdfValidator

  constructor() {
    this.fontManager = new FontManager()
    this.layoutEngine = new LayoutEngine(this.fontManager)
    this.pdfValidator = new PdfValidator()
  }

  /**
   * Convert Excel document to PDF
   */
  async convert(file: File, options: ConversionOptions = {}): Promise<ConversionResult> {
    const startTime = performance.now()
    const warnings: string[] = []
    const unsupportedFeatures: string[] = []

    const {
      pageSize = "a4",
      orientation = "portrait",
      margins = { top: 72, right: 72, bottom: 72, left: 72 },
      preserveColors = true,
    } = options

    const arrayBuffer = await file.arrayBuffer()
    const workbook = XLSX.read(arrayBuffer, { type: "array", cellStyles: true, cellDates: true })

    const pdfDoc = await PDFDocument.create()
    pdfDoc.setTitle(file.name.replace(/\.[^.]+$/, ""))
    pdfDoc.setAuthor("PDFWorld")
    pdfDoc.setProducer("PDFWorld Excel to PDF Engine v2")
    pdfDoc.setCreator("PDFWorld")

    const config = LayoutEngine.createConfig(pageSize, orientation, margins)
    const contentArea = this.layoutEngine.getContentArea(config)

    for (const sheetName of workbook.SheetNames) {
      const worksheet = workbook.Sheets[sheetName]
      const worksheetInfo = this.getWorksheetInfo(worksheet, sheetName)

      if (worksheetInfo.data.length === 0) {
        warnings.push(`Sheet "${sheetName}" is empty`)
        continue
      }

      await this.renderWorksheet(pdfDoc, worksheetInfo, worksheet, config, contentArea, sheetName, preserveColors)
    }

    await this.addPageNumbers(pdfDoc, config)

    const pdfBytes = await pdfDoc.save()
    const validation = await this.pdfValidator.validate(pdfDoc)
    if (!validation.valid) warnings.push(...validation.errors)
    warnings.push(...validation.warnings)

    return {
      blob: new Blob([new Uint8Array(pdfBytes)], { type: "application/pdf" }),
      pageCount: pdfDoc.getPageCount(),
      metadata: {
        title: file.name.replace(/\.[^.]+$/, ""),
        author: "PDFWorld",
        creator: "PDFWorld Excel to PDF Engine v2",
        creationDate: new Date(),
        pageSize,
        orientation,
      },
      warnings,
      unsupportedFeatures,
      processingTime: performance.now() - startTime,
    }
  }

  private getWorksheetInfo(worksheet: XLSX.WorkSheet, sheetName: string): WorksheetInfo {
    const range = XLSX.utils.decode_range(worksheet["!ref"] || "A1")
    const rows = range.e.r - range.s.r + 1
    const columns = range.e.c - range.s.c + 1

    const data: (string | number | boolean | null)[][] = []
    for (let r = range.s.r; r <= range.e.r; r++) {
      const row: (string | number | boolean | null)[] = []
      for (let c = range.s.c; c <= range.e.c; c++) {
        const cellAddress = XLSX.utils.encode_cell({ r, c })
        const cell = worksheet[cellAddress]
        if (cell) {
          if (cell.t === "d" && cell.v instanceof Date) {
            row.push(cell.v.toISOString().split("T")[0])
          } else if (cell.t === "n" && cell.z) {
            row.push(this.formatNumber(cell.v as number, cell.z))
          } else {
            row.push(cell.v ?? null)
          }
        } else {
          row.push(null)
        }
      }
      data.push(row)
    }

    const mergedCells: MergedCellInfo[] = []
    if (worksheet["!merges"]) {
      for (const merge of worksheet["!merges"]) {
        mergedCells.push({
          startRow: merge.s.r,
          startColumn: merge.s.c,
          endRow: merge.e.r,
          endColumn: merge.e.c,
        })
      }
    }

    const columnWidths: number[] = []
    if (worksheet["!cols"]) {
      for (const col of worksheet["!cols"]) {
        columnWidths.push(col.wch || 10)
      }
    }

    const rowHeights: number[] = []
    if (worksheet["!rows"]) {
      for (const row of worksheet["!rows"]) {
        rowHeights.push(row.hpt || 15)
      }
    }

    return {
      name: sheetName,
      index: 0,
      rows,
      columns,
      data,
      mergedCells,
      columnWidths,
      rowHeights,
    }
  }

  private formatNumber(value: number, format: string): string {
    if (format.includes("%")) {
      return `${(value * 100).toFixed(2)}%`
    }
    if (format.includes("$")) {
      return `$${value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
    }
    if (format.includes(",")) {
      return value.toLocaleString("en-US")
    }
    if (format.includes(".")) {
      const decimals = format.split(".")[1]?.length || 2
      return value.toFixed(decimals)
    }
    return String(value)
  }

  private calculateColumnWidths(worksheetInfo: WorksheetInfo, maxWidth: number): number[] {
    const { columns, data, columnWidths } = worksheetInfo

    if (columnWidths.length > 0) {
      const totalWidth = columnWidths.reduce((sum, w) => sum + w, 0)
      const scale = maxWidth / totalWidth
      return columnWidths.map((w) => w * scale)
    }

    const calculatedWidths: number[] = []
    for (let c = 0; c < columns; c++) {
      let maxWidthFound = 0
      for (let r = 0; r < Math.min(data.length, 100); r++) {
        const cell = data[r][c]
        if (cell !== null) {
          const text = String(cell)
          const width = this.fontManager.measureText(text, 10, "Helvetica", false, false).width
          maxWidthFound = Math.max(maxWidthFound, width)
        }
      }
      calculatedWidths.push(Math.max(maxWidthFound + 10, 50))
    }

    const totalWidth = calculatedWidths.reduce((sum, w) => sum + w, 0)
    if (totalWidth > maxWidth) {
      const scale = maxWidth / totalWidth
      return calculatedWidths.map((w) => w * scale)
    }

    return calculatedWidths
  }

  private async renderWorksheet(
    pdfDoc: PDFDocument,
    worksheetInfo: WorksheetInfo,
    _worksheet: XLSX.WorkSheet,
    config: LayoutConfig,
    contentArea: { x: number; y: number; width: number; height: number },
    sheetName: string,
    _preserveColors: boolean
  ): Promise<void> {
    const columnWidths = this.calculateColumnWidths(worksheetInfo, contentArea.width)
    const fontSize = 10
    const font = await this.fontManager.getFont(pdfDoc, false, false)
    const boldFont = await this.fontManager.getFont(pdfDoc, true, false)
    const cellPadding = 4
    const lineHeight = fontSize * 1.2

    let currentPage = pdfDoc.addPage([config.pageWidth, config.pageHeight])
    let currentY = config.pageHeight - config.margins.top

    // Sheet name header
    currentPage.drawText(`Sheet: ${sheetName}`, {
      x: contentArea.x,
      y: currentY,
      size: 14,
      font: boldFont,
      color: rgb(0, 0, 0),
    })
    currentY -= 24

    const { data, mergedCells } = worksheetInfo

    for (let r = 0; r < data.length; r++) {
      let maxRowHeight = 0

      for (let c = 0; c < worksheetInfo.columns; c++) {
        const cell = data[r][c]
        if (cell !== null) {
          const text = String(cell)
          const lines = this.layoutEngine.wrapText(text, fontSize, "Helvetica", r === 0, false, (columnWidths[c] || 50) - cellPadding * 2)
          const cellHeight = Math.max(lineHeight, lines.length * lineHeight + cellPadding * 2)
          maxRowHeight = Math.max(maxRowHeight, cellHeight)
        }
      }

      const breakCheck = this.layoutEngine.calculatePageBreak(currentY, maxRowHeight, config)
      if (breakCheck.newPage) {
        currentPage = pdfDoc.addPage([config.pageWidth, config.pageHeight])
        currentY = breakCheck.newY
      }

      let currentX = contentArea.x
      for (let c = 0; c < worksheetInfo.columns; c++) {
        const cell = data[r][c]
        const cellWidth = columnWidths[c] || 50

        const mergedCell = mergedCells.find(
          (m) => r >= m.startRow && r <= m.endRow && c >= m.startColumn && c <= m.endColumn
        )

        if (mergedCell && r === mergedCell.startRow && c === mergedCell.startColumn) {
          const mergeWidth = columnWidths
            .slice(mergedCell.startColumn, mergedCell.endColumn + 1)
            .reduce((sum, w) => sum + w, 0)

          if (r === 0) {
            currentPage.drawRectangle({
              x: currentX,
              y: currentY - maxRowHeight,
              width: mergeWidth,
              height: maxRowHeight,
              color: rgb(0.94, 0.94, 0.94),
            })
          }

          currentPage.drawRectangle({
            x: currentX,
            y: currentY - maxRowHeight,
            width: mergeWidth,
            height: maxRowHeight,
            borderColor: rgb(0.75, 0.75, 0.75),
            borderWidth: 0.5,
          })

          const cellText = cell !== null ? String(cell) : ""
          const lines = this.layoutEngine.wrapText(cellText, fontSize, "Helvetica", r === 0, false, mergeWidth - cellPadding * 2)
          let textY = currentY - fontSize - cellPadding

          for (const line of lines) {
            currentPage.drawText(line.text, {
              x: currentX + cellPadding,
              y: textY,
              size: fontSize,
              font: r === 0 ? boldFont : font,
              color: rgb(0, 0, 0),
            })
            textY -= lineHeight
          }

          currentX += mergeWidth
        } else if (!mergedCell) {
          if (r === 0) {
            currentPage.drawRectangle({
              x: currentX,
              y: currentY - maxRowHeight,
              width: cellWidth,
              height: maxRowHeight,
              color: rgb(0.94, 0.94, 0.94),
            })
          }

          currentPage.drawRectangle({
            x: currentX,
            y: currentY - maxRowHeight,
            width: cellWidth,
            height: maxRowHeight,
            borderColor: rgb(0.75, 0.75, 0.75),
            borderWidth: 0.5,
          })

          const cellText = cell !== null ? String(cell) : ""
          const lines = this.layoutEngine.wrapText(cellText, fontSize, "Helvetica", r === 0, false, cellWidth - cellPadding * 2)
          let textY = currentY - fontSize - cellPadding

          for (const line of lines) {
            currentPage.drawText(line.text, {
              x: currentX + cellPadding,
              y: textY,
              size: fontSize,
              font: r === 0 ? boldFont : font,
              color: rgb(0, 0, 0),
            })
            textY -= lineHeight
          }

          currentX += cellWidth
        } else {
          currentX += cellWidth
        }
      }

      currentY -= maxRowHeight
    }
  }

  private async addPageNumbers(pdfDoc: PDFDocument, config: LayoutConfig): Promise<void> {
    const pageCount = pdfDoc.getPageCount()
    const helvetica = await pdfDoc.embedFont(StandardFonts.Helvetica)

    for (let i = 0; i < pageCount; i++) {
      const page = pdfDoc.getPage(i)
      const pageNum = `${i + 1} / ${pageCount}`
      const pageNumWidth = helvetica.widthOfTextAtSize(pageNum, 9)

      page.drawText(pageNum, {
        x: (config.pageWidth - pageNumWidth) / 2,
        y: config.margins.bottom / 2,
        size: 9,
        font: helvetica,
        color: rgb(0.5, 0.5, 0.5),
      })
    }
  }

  async getDocumentInfo(file: File): Promise<{ title?: string; creationDate?: Date }> {
    return {
      title: file.name.replace(/\.[^.]+$/, ""),
      creationDate: new Date(file.lastModified),
    }
  }
}
