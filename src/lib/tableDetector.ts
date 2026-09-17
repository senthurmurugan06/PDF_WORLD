// ============================================================
// Table Detector - Pluggable Abstraction
// ============================================================
//
// Interface: TableDetector
// Implementation: PdfJsTableDetector (client-side via pdf.js)
//
// Future replacements: Custom ML-based detector, cloud API, etc.
// ============================================================

import type {
  ExtractedTable,
  RowData,
  CellData,
  TableBounds,
  TableDetectionMode,
  DataType,
} from "@/types/pdfToExcel"

// --- Engine Interface ---

export interface TableDetector {
  /** Detect tables on a page from text content and positions */
  detectTables(
    pageIndex: number,
    textContent: string,
    textItems: readonly TextItem[],
    pageWidth: number,
    pageHeight: number,
    mode: TableDetectionMode
  ): readonly ExtractedTable[]

  /** Release resources */
  dispose(): void
}

// --- Text item from pdf.js ---
export interface TextItem {
  readonly str: string
  readonly dir: string
  readonly transform: readonly number[]
  readonly width: number
  readonly height: number
  readonly fontName: string
  readonly hasEOL: boolean
}

// --- Internal types ---
interface PositionedText {
  text: string
  x: number
  y: number
  width: number
  height: number
  fontName: string
  fontSize: number
  lineY: number
}

// --- Client Implementation ---

export class PdfJsTableDetector implements TableDetector {
  detectTables(
    pageIndex: number,
    _textContent: string,
    textItems: readonly TextItem[],
    pageWidth: number,
    pageHeight: number,
    mode: TableDetectionMode
  ): readonly ExtractedTable[] {
    if (mode === "none" || textItems.length === 0) return []

    const positioned = this.buildPositionedText(textItems)
    if (positioned.length === 0) return []

    if (mode === "text") {
      return [this.createSingleTableFromText(positioned, pageIndex)]
    }

    // Auto or Grid mode: detect rows and columns
    const rows = this.detectRows(positioned, pageWidth)
    if (rows.length < 2) return []

    const columns = this.detectColumns(rows, pageWidth)
    if (columns.length < 2) return []

    const tables = this.buildTablesFromGrid(rows, columns, positioned, pageIndex, pageWidth, pageHeight)
    return tables
  }

  private buildPositionedText(items: readonly TextItem[]): PositionedText[] {
    return items
      .filter((item) => item.str.trim().length > 0)
      .map((item) => {
        const fontSize = Math.abs(item.transform[3]) || 10
        return {
          text: item.str.trim(),
          x: item.transform[4],
          y: item.transform[5],
          width: item.width,
          height: item.height,
          fontName: item.fontName,
          fontSize,
          lineY: Math.round(item.transform[5] * 10) / 10,
        }
      })
  }

  private detectRows(items: PositionedText[], _pageWidth: number): PositionedText[][] {
    if (items.length === 0) return []

    const sorted = [...items].sort((a, b) => a.lineY - b.lineY || a.x - b.x)
    const rows: PositionedText[][] = []
    let currentRow: PositionedText[] = [sorted[0]]
    let currentY = sorted[0].lineY

    for (let i = 1; i < sorted.length; i++) {
      const item = sorted[i]
      if (Math.abs(item.lineY - currentY) < 6) {
        currentRow.push(item)
      } else {
        currentRow.sort((a, b) => a.x - b.x)
        rows.push(currentRow)
        currentRow = [item]
        currentY = item.lineY
      }
    }
    currentRow.sort((a, b) => a.x - b.x)
    rows.push(currentRow)
    return rows
  }

  private detectColumns(rows: PositionedText[][], _pageWidth: number): number[] {
    const allX = new Set<number>()
    for (const row of rows) {
      for (const item of row) {
        allX.add(Math.round(item.x / 5) * 5)
      }
    }
    const sortedX = [...allX].sort((a, b) => a - b)

    const columns: number[] = [sortedX[0]]
    for (let i = 1; i < sortedX.length; i++) {
      if (sortedX[i] - sortedX[i - 1] > 15) {
        columns.push(sortedX[i])
      }
    }
    return columns
  }

  private buildTablesFromGrid(
    rows: PositionedText[][],
    columns: number[],
    _allItems: PositionedText[],
    pageIndex: number,
    pageWidth: number,
    _pageHeight: number
  ): readonly ExtractedTable[] {
    if (rows.length < 2 || columns.length < 2) return []

    const tableRows: RowData[] = []
    let hasHeader = false

    for (let r = 0; r < rows.length; r++) {
      const row = rows[r]
      const cells: CellData[] = []

      for (let c = 0; c < columns.length; c++) {
        const colStart = columns[c]
        const colEnd = c < columns.length - 1 ? columns[c + 1] : pageWidth
        const matching = row.filter((item) => {
          const itemCenter = item.x + item.width / 2
          return itemCenter >= colStart - 10 && itemCenter < colEnd + 10
        })
        const cellText = matching.map((m) => m.text).join(" ")
        const isHeaderRow = r === 0

        if (isHeaderRow && cellText.trim().length > 0) hasHeader = true

        cells.push({
          value: cellText,
          dataType: this.detectDataType(cellText),
          formula: null,
          numberFormat: null,
          fontFamily: matching[0]?.fontName || "Arial",
          fontSize: matching[0]?.fontSize || 10,
          bold: isHeaderRow,
          italic: false,
          color: "#000000",
          backgroundColor: isHeaderRow ? "#f0f0f0" : "#ffffff",
          alignment: "left",
          borders: {
            top: r === 0,
            bottom: r === rows.length - 1,
            left: c === 0,
            right: c === columns.length - 1,
            color: "#000000",
            width: 1,
          },
        })
      }

      tableRows.push({
        cells,
        height: null,
        isHeader: r === 0,
      })
    }

    const bounds: TableBounds = {
      x: columns[0],
      y: rows[0][0]?.lineY || 0,
      width: pageWidth - columns[0],
      height: (rows[rows.length - 1][0]?.lineY || 0) - (rows[0][0]?.lineY || 0),
    }

    return [{
      pageIndex,
      rows: tableRows,
      columnCount: columns.length,
      hasHeader,
      bounds,
      confidence: 0.8,
    }]
  }

  private createSingleTableFromText(items: PositionedText[], pageIndex: number): ExtractedTable {
    const rows = this.detectRows(items, 612)
    if (rows.length === 0) {
      return {
        pageIndex,
        rows: [{ cells: [{ value: items.map((i) => i.text).join(" "), dataType: "text" as DataType, formula: null, numberFormat: null, fontFamily: "Arial", fontSize: 10, bold: false, italic: false, color: "#000000", backgroundColor: "#ffffff", alignment: "left" as const, borders: null }], height: null, isHeader: false }],
        columnCount: 1,
        hasHeader: false,
        bounds: { x: 0, y: 0, width: 612, height: 792 },
        confidence: 0.5,
      }
    }

    const tableRows: RowData[] = rows.map((row, r) => ({
      cells: row.map((item) => ({
        value: item.text,
        dataType: this.detectDataType(item.text),
        formula: null,
        numberFormat: null,
        fontFamily: item.fontName,
        fontSize: item.fontSize,
        bold: r === 0,
        italic: false,
        color: "#000000",
        backgroundColor: r === 0 ? "#f0f0f0" : "#ffffff",
        alignment: "left" as const,
        borders: null,
      })),
      height: null,
      isHeader: r === 0,
    }))

    return {
      pageIndex,
      rows: tableRows,
      columnCount: Math.max(...rows.map((r) => r.length)),
      hasHeader: true,
      bounds: { x: 0, y: 0, width: 612, height: 792 },
      confidence: 0.6,
    }
  }

  private detectDataType(value: string): DataType {
    const trimmed = value.trim()
    if (trimmed.length === 0) return "text"
    if (/^(true|false|yes|no)$/i.test(trimmed)) return "boolean"
    if (/^[\$€£¥]\s*[\d,]+\.?\d*$/.test(trimmed)) return "currency"
    if (/^\d+\.?\d*%$/.test(trimmed)) return "percentage"
    if (/^\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4}$/.test(trimmed)) return "date"
    if (/^\d{1,2}:\d{2}(:\d{2})?(\s*(AM|PM))?$/i.test(trimmed)) return "time"
    if (/^-?[\d,]+\.?\d*$/.test(trimmed.replace(/,/g, ""))) return "number"
    if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) return "date"
    return "text"
  }

  dispose(): void {
    // Nothing to clean up
  }
}

// --- Engine Factory ---

export function createTableDetector(): TableDetector {
  return new PdfJsTableDetector()
}
