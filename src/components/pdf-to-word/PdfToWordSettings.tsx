// ============================================================
// PDF to Word - Right Sidebar (Settings)
//
// Phase 52: conversion runs on the server (real .docx). The
// previous panel offered output formats (doc/rtf/odt were renamed
// .docx bytes), an OCR mode whose results the exporter never
// read, and preservation toggles the text-only heuristic engine
// could not honour. Those fake options are gone; what remains is
// an honest description of what the server does.
// ============================================================

import { Info } from "lucide-react"
import { usePdfToWordStore } from "@/store/pdfToWordStore"

export default function PdfToWordSettings() {
  const serverNotice = usePdfToWordStore((s) => s.serverNotice)

  return (
    <div className="w-72 border-l border-border bg-card flex flex-col h-full overflow-y-auto">
      <div className="p-3 border-b border-border flex items-center justify-between">
        <h3 className="text-sm font-medium">Settings</h3>
      </div>
      <div className="p-3 space-y-5">
        <div className="bg-muted/50 rounded p-2 flex gap-2 text-xs text-muted-foreground">
          <Info className="h-4 w-4 shrink-0 mt-0.5" />
          <p>
            Conversion runs on the server and produces an editable .docx
            file with layout, tables and images reconstructed. The full
            document is converted; page selection is not applied yet.
          </p>
        </div>
        <div className="bg-muted/50 rounded p-2 flex gap-2 text-xs text-muted-foreground">
          <Info className="h-4 w-4 shrink-0 mt-0.5" />
          <p>
            Scanned PDFs (no selectable text) need OCR, which is not
            available on the server yet — they will be reported as an
            error rather than producing an empty document.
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
