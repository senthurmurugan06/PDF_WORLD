// ============================================================
// PDF to PowerPoint - Right Sidebar (Settings)
//
// Phase 52: conversion runs on the server in one of two explicit
// modes. The previous panel offered OCR / slide-size /
// preservation options that the broken in-browser engine did not
// honour (its .pptx output was corrupt); those fake options are
// gone. The mode choice below is real and labelled with its
// limitations -- there is no silent fallback between modes.
// ============================================================

import { Info } from "lucide-react"
import { Label } from "@/components/ui/label"
import { usePdfToPptStore, type PptConversionMode } from "@/store/pdfToPptStore"

const MODE_OPTIONS: readonly {
  value: PptConversionMode
  label: string
  description: string
}[] = [
  {
    value: "visual",
    label: "Visual (exact look)",
    description:
      "Each page becomes a slide image. Pixel-perfect, but slides are not editable and text is not searchable.",
  },
  {
    value: "editable",
    label: "Editable (approximate)",
    description:
      "Text boxes are reconstructed so you can edit the text. Fonts, shapes, images and backgrounds are approximate and may differ from the PDF.",
  },
]

export default function PdfToPptSettings() {
  const pptMode = usePdfToPptStore((s) => s.pptMode)
  const setPptMode = usePdfToPptStore((s) => s.actions.setPptMode)
  const serverNotice = usePdfToPptStore((s) => s.serverNotice)

  return (
    <div className="w-72 border-l border-border bg-card flex flex-col h-full overflow-y-auto">
      <div className="p-3 border-b border-border flex items-center justify-between">
        <h3 className="text-sm font-medium">Settings</h3>
      </div>
      <div className="p-3 space-y-5">
        <div className="space-y-2">
          <Label className="text-xs font-medium">Conversion Mode</Label>
          <div className="space-y-2">
            {MODE_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                className={`w-full p-2 rounded border text-xs text-left transition-colors ${
                  pptMode === opt.value
                    ? "bg-blue-50 border-blue-200 text-blue-700"
                    : "hover:bg-muted border-transparent"
                }`}
                onClick={() => setPptMode(opt.value)}
              >
                <div className="font-medium">{opt.label}</div>
                <div className="text-[10px] text-muted-foreground mt-0.5">
                  {opt.description}
                </div>
              </button>
            ))}
          </div>
        </div>

        <div className="bg-muted/50 rounded p-2 flex gap-2 text-xs text-muted-foreground">
          <Info className="h-4 w-4 shrink-0 mt-0.5" />
          <p>
            Conversion runs on the server and produces a real .pptx file.
            The full document is converted; page selection is not applied
            yet. Scanned PDFs need OCR, which is not available on the
            server — they will be reported as an error rather than
            producing empty slides.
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
