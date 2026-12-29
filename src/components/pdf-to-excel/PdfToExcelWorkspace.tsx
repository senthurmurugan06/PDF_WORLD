// ============================================================
// PDF to Excel - Main Workspace
// ============================================================

import { useState, useEffect, useCallback } from "react"
import { X, FileText } from "lucide-react"
import { Button } from "@/components/ui/button"
import { usePdfToExcelStore } from "@/store/pdfToExcelStore"
import { usePdfExcelUpload } from "@/hooks/usePdfExcelUpload"
import { usePdfExcelConversion } from "@/hooks/usePdfExcelConversion"
import PdfToExcelToolbar from "./PdfToExcelToolbar"
import ConversionServerNotice from "@/components/pdf-conversion/ConversionServerNotice"
import PdfToExcelSidebar from "./PdfToExcelSidebar"
import PdfToExcelPreview from "./PdfToExcelPreview"
import PdfToExcelSettings from "./PdfToExcelSettings"
import PdfToExcelProgress from "./PdfToExcelProgress"
import PdfToExcelPasswordDialog from "./PdfToExcelPasswordDialog"

interface PdfToExcelWorkspaceProps {
  onCancel: () => void
}

export default function PdfToExcelWorkspace({ onCancel }: PdfToExcelWorkspaceProps) {
  const showSettings = usePdfToExcelStore((s) => s.showSettings)
  const serverNotice = usePdfToExcelStore((s) => s.serverNotice)
  const files = usePdfToExcelStore((s) => s.files)
  const { handleDrop } = usePdfExcelUpload()
  const { startConversion, canConvert } = usePdfExcelConversion()
  const [isDragOver, setIsDragOver] = useState(false)

  const pendingPasswordFile = files.find((f) => f.status === "pending" && f.error === "Password required")

  const onDragOver = useCallback((e: React.DragEvent) => { e.preventDefault(); e.stopPropagation(); if (e.dataTransfer.types.includes("Files")) setIsDragOver(true) }, [])
  const onDragLeave = useCallback((e: React.DragEvent) => { e.preventDefault(); e.stopPropagation(); if (e.currentTarget === e.target) setIsDragOver(false) }, [])
  const onDrop = useCallback((e: React.DragEvent) => { e.preventDefault(); e.stopPropagation(); setIsDragOver(false); handleDrop(e) }, [handleDrop])

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancel()
      if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); if (canConvert) startConversion() }
    }
    window.addEventListener("keydown", handler)
    return () => window.removeEventListener("keydown", handler)
  }, [onCancel, canConvert, startConversion])

  // Health-aware UI: surface unreachable / licence-gated engine up front
  useEffect(() => {
    void usePdfToExcelStore.getState().actions.checkServerHealth()
  }, [])

  // No reset-on-unmount: StrictMode simulated unmount would wipe the
  // seeded selection (Phase 53.1). Stale files are replaced on the
  // next selection and cleared on tool change (clearSeededStores).

  return (
    <div className="fixed inset-0 z-50 bg-background flex flex-col" onDragOver={onDragOver} onDragLeave={onDragLeave} onDrop={onDrop}>
      <div className="flex items-center justify-between border-b border-border px-4 py-2 bg-card">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded bg-green-500 flex items-center justify-center"><span className="text-white font-bold text-sm">XLS</span></div>
          <div>
            <h1 className="text-sm font-semibold">PDF to Excel</h1>
            <p className="text-xs text-muted-foreground">Extract tables from PDFs to editable spreadsheets</p>
          </div>
        </div>
        <Button variant="outline" size="sm" onClick={onCancel}><X className="h-4 w-4 mr-1" /> Close</Button>
      </div>
      <PdfToExcelToolbar />
      <ConversionServerNotice notice={serverNotice} />
      <div className="flex-1 flex overflow-hidden relative">
        <PdfToExcelSidebar />
        <PdfToExcelPreview />
        {showSettings && <PdfToExcelSettings />}
        {isDragOver && (
          <div className="absolute inset-0 z-50 bg-green-500/10 border-2 border-dashed border-green-500 flex items-center justify-center pointer-events-none">
            <div className="bg-white rounded-xl shadow-lg p-8 text-center"><FileText className="h-12 w-12 text-green-500 mx-auto mb-3" /><p className="text-sm font-medium text-green-700">Drop PDF files here</p><p className="text-xs text-green-500 mt-1">Release to add files</p></div>
          </div>
        )}
      </div>
      <PdfToExcelProgress />
      {pendingPasswordFile && <PdfToExcelPasswordDialog fileId={pendingPasswordFile.id} fileName={pendingPasswordFile.name} onClose={() => {}} />}
    </div>
  )
}
