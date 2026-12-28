// ============================================================
// PDF to Excel - Right Sidebar (Settings)
//
// Phase 52: conversion runs on the server (real .xlsx from table
// extraction). The previous panel offered formats and OCR /
// preservation options the in-browser positional heuristic could
// not honour -- and that heuristic silently produced an empty
// sheet when table detection failed. Those fake options are
// gone; failures and warnings from the server are shown instead.
// ============================================================

import { Info } from "lucide-react"
import { usePdfToExcelStore } from "@/store/pdfToExcelStore"

export default function PdfToExcelSettings() {
  const serverNotice = usePdfToExcelStore((s) => s.serverNotice)

  return (
    <div className="w-72 border-l border-border bg-card flex flex-col h-full overflow-y-auto">
      <div className="p-3 border-b border-border flex items-center justify-between">
        <h3 className="text-sm font-medium">Settings</h3>
      </div>
      <div className="p-3 space-y-5">
        <div className="bg-muted/50 rounded p-2 flex gap-2 text-xs text-muted-foreground">
          <Info className="h-4 w-4 shrink-0 mt-0.5" />
          <p>
            Conversion runs on the server: tables are extracted into a
            real .xlsx workbook. The full document is converted; page
            selection is not applied yet. Borderless tables are harder
            to detect and may come back incomplete — server warnings
            are shown with the result.
          </p>
        </div>
        <div className="bg-muted/50 rounded p-2 flex gap-2 text-xs text-muted-foreground">
          <Info className="h-4 w-4 shrink-0 mt-0.5" />
          <p>
            Scanned PDFs (no selectable text) need OCR, which is not
            available on the server yet — they will be reported as an
            error rather than producing an empty sheet.
          </p>
        </div>
        {serverNotice && (
          <div className="rounded border border-amber-200 bg-amber-50 p-2 text-xs text-amber-800">
            {serverNotice}
          </div>
        )}
      </div>
    </div>
  )
}
