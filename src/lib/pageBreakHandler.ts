// ============================================================
// Page Break Handler - Handles Excel page break settings
// ============================================================

export interface PageBreak {
  readonly row: number
  readonly column?: number
  readonly type: "manual" | "automatic"
}

export interface PrintArea {
  readonly startRow: number
  readonly startCol: number
  readonly endRow: number
  readonly endCol: number
}

export interface PageSetup {
  readonly fitToWidth?: number
  readonly fitToHeight?: number
  readonly scale?: number
  readonly printArea?: PrintArea
  readonly horizontalBreaks?: PageBreak[]
  readonly verticalBreaks?: PageBreak[]
  readonly rowBreaks?: number[]
  readonly columnBreaks?: number[]
}

/**
 * Parse page breaks from Excel worksheet
 */
export function parsePageBreaks(
  rowBreaks?: number[],
  columnBreaks?: number[]
): PageBreak[] {
  const breaks: PageBreak[] = []

  if (rowBreaks) {
    for (const row of rowBreaks) {
      breaks.push({
        row,
        type: "automatic",
      })
    }
  }

  if (columnBreaks) {
    for (const col of columnBreaks) {
      breaks.push({
        row: 0,
        column: col,
        type: "automatic",
      })
    }
  }

  return breaks
}

/**
 * Calculate content height before page break
 */
export function calculateContentBeforeBreak(
  rowHeights: number[],
  breaks: number[],
  startRow: number = 0
): { endRow: number; totalHeight: number } {
  let totalHeight = 0
  let endRow = startRow

  for (let r = startRow; r < rowHeights.length; r++) {
    const rowHeight = rowHeights[r] || 18

    // Check if this row is a break point
    if (breaks.includes(r) && r > startRow) {
      break
    }

    totalHeight += rowHeight
    endRow = r + 1
  }

  return { endRow, totalHeight }
}

/**
 * Split rows into pages based on page breaks
 */
export function splitRowsIntoPages(
  rowCount: number,
  rowHeights: number[],
  pageHeight: number,
  breaks?: number[]
): number[] {
  const pages: number[] = []
  let currentRow = 0
  let currentHeight = 0

  for (let r = 0; r < rowCount; r++) {
    const rowHeight = rowHeights[r] || 18

    // Check if we need to break
    const isBreakRow = breaks?.includes(r) || false
    const isPageFull = currentHeight + rowHeight > pageHeight

    if ((isBreakRow || isPageFull) && r > 0) {
      pages.push(currentRow)
      currentRow = r
      currentHeight = 0
    }

    currentHeight += rowHeight
  }

  // Add last page
  if (currentRow < rowCount) {
    pages.push(currentRow)
  }

  return pages
}

/**
 * Split columns into pages based on column breaks
 */
export function splitColumnsIntoPages(
  colCount: number,
  colWidths: number[],
  pageWidth: number,
  breaks?: number[]
): number[] {
  const pages: number[] = []
  let currentCol = 0
  let currentWidth = 0

  for (let c = 0; c < colCount; c++) {
    const colWidth = colWidths[c] || 64

    // Check if we need to break
    const isBreakCol = breaks?.includes(c) || false
    const isPageFull = currentWidth + colWidth > pageWidth

    if ((isBreakCol || isPageFull) && c > 0) {
      pages.push(currentCol)
      currentCol = c
      currentWidth = 0
    }

    currentWidth += colWidth
  }

  // Add last page
  if (currentCol < colCount) {
    pages.push(currentCol)
  }

  return pages
}

/**
 * Apply page breaks to worksheet rendering
 */
export function applyPageBreaks(
  rowHeights: number[],
  colWidths: number[],
  pageHeight: number,
  pageWidth: number,
  pageSetup?: PageSetup
): {
  rowPages: number[]
  colPages: number[]
} {
  const rowBreaks = pageSetup?.rowBreaks || pageSetup?.horizontalBreaks?.map((b) => b.row)
  const colBreaks = pageSetup?.columnBreaks || pageSetup?.verticalBreaks?.map((b) => b.column || 0)

  const rowPages = splitRowsIntoPages(rowHeights.length, rowHeights, pageHeight, rowBreaks)
  const colPages = splitColumnsIntoPages(colWidths.length, colWidths, pageWidth, colBreaks)

  return { rowPages, colPages }
}

/**
 * Get page dimensions for a specific page
 */
export function getPageDimensions(
  pageIndex: number,
  rowPages: number[],
  colPages: number[],
  rowHeights: number[],
  colWidths: number[],
  rowOffset: number = 0,
  colOffset: number = 0
): {
  startRow: number
  endRow: number
  startCol: number
  endCol: number
  width: number
  height: number
} {
  const startRow = rowPages[pageIndex] || 0
  const endRow = pageIndex < rowPages.length - 1 ? rowPages[pageIndex + 1] : rowHeights.length
  const startCol = colPages[pageIndex] || 0
  const endCol = pageIndex < colPages.length - 1 ? colPages[pageIndex + 1] : colWidths.length

  let width = 0
  for (let c = startCol; c < endCol; c++) {
    width += colWidths[c] || 64
  }

  let height = 0
  for (let r = startRow; r < endRow; r++) {
    height += rowHeights[r] || 18
  }

  return {
    startRow: startRow + rowOffset,
    endRow: endRow + rowOffset,
    startCol: startCol + colOffset,
    endCol: endCol + colOffset,
    width,
    height,
  }
}
