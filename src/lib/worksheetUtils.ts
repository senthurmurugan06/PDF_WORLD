// ============================================================
// Excel to PDF - Worksheet Utilities
// ============================================================

import type { WorksheetInfo } from "@/types/excel"

export function toggleWorksheetSelection(worksheets: readonly WorksheetInfo[], index: number): readonly WorksheetInfo[] {
  return worksheets.map((ws) =>
    ws.index === index ? { ...ws, selected: !ws.selected } : ws
  )
}

export function selectAllWorksheets(worksheets: readonly WorksheetInfo[]): readonly WorksheetInfo[] {
  return worksheets.map((ws) => ({ ...ws, selected: true }))
}

export function deselectAllWorksheets(worksheets: readonly WorksheetInfo[]): readonly WorksheetInfo[] {
  return worksheets.map((ws) => ({ ...ws, selected: false }))
}

export function getSelectedWorksheets(worksheets: readonly WorksheetInfo[]): readonly WorksheetInfo[] {
  return worksheets.filter((ws) => ws.selected)
}

export function getSelectedIndices(worksheets: readonly WorksheetInfo[]): number[] {
  return worksheets.filter((ws) => ws.selected).map((ws) => ws.index)
}

export function reorderWorksheets(worksheets: readonly WorksheetInfo[], fromIndex: number, toIndex: number): readonly WorksheetInfo[] {
  const arr = [...worksheets]
  const [moved] = arr.splice(fromIndex, 1)
  arr.splice(toIndex, 0, moved)
  return arr.map((ws, i) => ({ ...ws, index: i }))
}
