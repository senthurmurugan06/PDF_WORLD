// ============================================================
// Conditional Formatting Renderer
// Renders Excel conditional formatting rules
// ============================================================

import { rgb } from "pdf-lib"
import type { CellData } from "./excelUtils"

export type ComparisonOperator =
  | "greaterThan"
  | "lessThan"
  | "equals"
  | "between"
  | "containsText"
  | "topN"
  | "bottomN"
  | "aboveAverage"
  | "belowAverage"
  | "duplicate"
  | "unique"

export interface ConditionalFormatRule {
  readonly type: "cellIs" | "colorScale" | "dataBar" | "iconSet" | "textRule" | "topRule"
  readonly range: string
  readonly operator?: ComparisonOperator
  readonly value1?: string | number
  readonly value2?: string | number
  readonly format?: ConditionalFormatStyle
  readonly priority?: number
}

export interface ConditionalFormatStyle {
  readonly fontColor?: string
  readonly backgroundColor?: string
  readonly bold?: boolean
  readonly italic?: boolean
  readonly underline?: boolean
  readonly strikeThrough?: boolean
  readonly borderTop?: BorderStyle
  readonly borderBottom?: BorderStyle
  readonly borderLeft?: BorderStyle
  readonly borderRight?: BorderStyle
}

export interface BorderStyle {
  readonly color?: string
  readonly style?: "thin" | "medium" | "thick" | "dashed" | "dotted"
}

export interface ColorStop {
  readonly value: number
  readonly color: string
}

/**
 * Evaluate a conditional format rule against a cell
 */
export function evaluateConditionalRule(
  rule: ConditionalFormatRule,
  cell: CellData,
  allCells?: Map<string, CellData>
): boolean {
  if (!cell.value && cell.value !== 0) return false

  const cellValue = typeof cell.value === "number" ? cell.value : parseFloat(String(cell.value))
  if (isNaN(cellValue)) return false

  switch (rule.operator) {
    case "greaterThan":
      return cellValue > (Number(rule.value1) || 0)
    case "lessThan":
      return cellValue < (Number(rule.value1) || 0)
    case "equals":
      return cellValue === (Number(rule.value1) || 0)
    case "between": {
      const min = Number(rule.value1) || 0
      const max = Number(rule.value2) || 0
      return cellValue >= min && cellValue <= max
    }
    case "containsText":
      return String(cell.value).toLowerCase().includes(String(rule.value1).toLowerCase())
    case "topN": {
      if (!allCells) return false
      const values = Array.from(allCells.values())
        .map((c) => (typeof c.value === "number" ? c.value : parseFloat(String(c.value))))
        .filter((v) => !isNaN(v))
        .sort((a, b) => b - a)
      const threshold = values[Number(rule.value1) - 1] || 0
      return cellValue >= threshold
    }
    case "bottomN": {
      if (!allCells) return false
      const vals = Array.from(allCells.values())
        .map((c) => (typeof c.value === "number" ? c.value : parseFloat(String(c.value))))
        .filter((v) => !isNaN(v))
        .sort((a, b) => a - b)
      const threshold = vals[Number(rule.value1) - 1] || 0
      return cellValue <= threshold
    }
    case "aboveAverage": {
      if (!allCells) return false
      const allVals = Array.from(allCells.values())
        .map((c) => (typeof c.value === "number" ? c.value : parseFloat(String(c.value))))
        .filter((v) => !isNaN(v))
      const avg = allVals.reduce((a, b) => a + b, 0) / allVals.length
      return cellValue > avg
    }
    case "belowAverage": {
      if (!allCells) return false
      const avgVals = Array.from(allCells.values())
        .map((c) => (typeof c.value === "number" ? c.value : parseFloat(String(c.value))))
        .filter((v) => !isNaN(v))
      const avgVal = avgVals.reduce((a, b) => a + b, 0) / avgVals.length
      return cellValue < avgVal
    }
    case "duplicate": {
      if (!allCells) return false
      const count = Array.from(allCells.values()).filter(
        (c) => c.value === cell.value
      ).length
      return count > 1
    }
    case "unique": {
      if (!allCells) return false
      const uniqueCount = Array.from(allCells.values()).filter(
        (c) => c.value === cell.value
      ).length
      return uniqueCount === 1
    }
    default:
      return false
  }
}

/**
 * Convert a conditional format style to pdf-lib color
 */
export function parseConditionalColor(
  colorStr: string | undefined
): ReturnType<typeof rgb> | null {
  if (!colorStr) return null

  const hex = colorStr.replace("#", "")
  if (hex.length !== 6) return null

  try {
    const r = parseInt(hex.substring(0, 2), 16) / 255
    const g = parseInt(hex.substring(2, 4), 16) / 255
    const b = parseInt(hex.substring(4, 6), 16) / 255
    return rgb(r, g, b)
  } catch {
    return null
  }
}

/**
 * Parse cell range string (e.g., "A1:B10") to coordinates
 */
export function parseCellRange(range: string): {
  startRow: number
  startCol: number
  endRow: number
  endCol: number
} {
  const parts = range.split(":")
  if (parts.length !== 2) {
    return { startRow: 0, startCol: 0, endRow: 0, endCol: 0 }
  }

  const parseCell = (cell: string) => {
    const match = cell.match(/^([A-Z]+)(\d+)$/)
    if (!match) return { row: 0, col: 0 }

    let col = 0
    for (let i = 0; i < match[1].length; i++) {
      col = col * 26 + (match[1].charCodeAt(i) - 64)
    }
    return { row: parseInt(match[2]) - 1, col: col - 1 }
  }

  const start = parseCell(parts[0])
  const end = parseCell(parts[1])

  return {
    startRow: start.row,
    startCol: start.col,
    endRow: end.row,
    endCol: end.col,
  }
}

/**
 * Get color scale color for a value
 */
export function getColorScaleColor(
  value: number,
  minValue: number,
  maxValue: number,
  stops: ColorStop[]
): string | null {
  if (stops.length < 2) return null
  if (minValue === maxValue) return stops[0].color

  const normalized = Math.max(0, Math.min(1, (value - minValue) / (maxValue - minValue)))

  // Find the two stops to interpolate between
  let lower = stops[0]
  let upper = stops[stops.length - 1]

  for (let i = 0; i < stops.length - 1; i++) {
    if (normalized >= stops[i].value && normalized <= stops[i + 1].value) {
      lower = stops[i]
      upper = stops[i + 1]
      break
    }
  }

  // Interpolate between the two stops
  const range = upper.value - lower.value
  const t = range === 0 ? 0 : (normalized - lower.value) / range

  const lowerHex = lower.color.replace("#", "")
  const upperHex = upper.color.replace("#", "")

  const lr = parseInt(lowerHex.substring(0, 2), 16)
  const lg = parseInt(lowerHex.substring(2, 4), 16)
  const lb = parseInt(lowerHex.substring(4, 6), 16)

  const ur = parseInt(upperHex.substring(0, 2), 16)
  const ug = parseInt(upperHex.substring(2, 4), 16)
  const ub = parseInt(upperHex.substring(4, 6), 16)

  const r = Math.round(lr + (ur - lr) * t)
  const g = Math.round(lg + (ug - lg) * t)
  const b = Math.round(lb + (ub - lb) * t)

  return `#${r.toString(16).padStart(2, "0")}${g.toString(16).padStart(2, "0")}${b.toString(16).padStart(2, "0")}`
}
