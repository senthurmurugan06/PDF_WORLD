// ============================================================
// PDF to PowerPoint - Main Workspace
// ============================================================

import { useState, useEffect, useCallback } from "react"
import { X, FileText } from "lucide-react"
import { Button } from "@/components/ui/button"
import { usePdfToPptStore } from "@/store/pdfToPptStore"
import { usePdfToPptUpload } from "@/hooks/usePdfToPptUpload"
import { usePdfToPptConversion } from "@/hooks/usePdfToPptConversion"
import PdfToPptToolbar from "./PdfToPptToolbar"
import ConversionServerNotice from "@/components/pdf-conversion/ConversionServerNotice"
import PdfToPptSidebar from "./PdfToPptSidebar"
import PdfToPptPreview from "./PdfToPptPreview"
import PdfToPptSettings from "./PdfToPptSettings"
import PdfToPptProgress from "./PdfToPptProgress"
import PdfToPptPasswordDialog from "./PdfToPptPasswordDialog"

interface PdfToPptWorkspaceProps {
  onCancel: () => void
}

export default function PdfToPptWorkspace({ onCancel }: PdfToPptWorkspaceProps) {
  const showSettings = usePdfToPptStore((s) => s.showSettings)
  const serverNotice = usePdfToPptStore((s) => s.serverNotice)
  const files = usePdfToPptStore((s) => s.files)
  const { handleDrop } = usePdfToPptUpload()
  const { startConversion, canConvert } = usePdfToPptConversion()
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
    void usePdfToPptStore.getState().actions.checkServerHealth()
  }, [])

  // No reset-on-unmount: StrictMode simulated unmount would wipe the
  // seeded selection (Phase 53.1). Stale files are replaced on the
  // next selection and cleared on tool change (clearSeededStores).

  return (
    <div className="fixed inset-0 z-50 bg-background flex flex-col" onDragOver={onDragOver} onDragLeave={onDragLeave} onDrop={onDrop}>
      <div className="flex items-center justify-between border-b border-border px-4 py-2 bg-card">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded bg-orange-500 flex items-center justify-center"><span className="text-white font-bold text-sm">PPT</span></div>
          <div>
            <h1 className="text-sm font-semibold">PDF to PowerPoint</h1>
            <p className="text-xs text-muted-foreground">Convert PDFs to PowerPoint — visual (exact look) or editable (approximate)</p>
          </div>
        </div>
        <Button variant="outline" size="sm" onClick={onCancel}><X className="h-4 w-4 mr-1" /> Close</Button>
      </div>
      <PdfToPptToolbar />
      <ConversionServerNotice notice={serverNotice} />
      <div className="flex-1 flex overflow-hidden relative">
        <PdfToPptSidebar />
        <PdfToPptPreview />
        {showSettings && <PdfToPptSettings />}
        {isDragOver && (
          <div className="absolute inset-0 z-50 bg-blue-500/10 border-2 border-dashed border-blue-500 flex items-center justify-center pointer-events-none">
            <div className="bg-white rounded-xl shadow-lg p-8 text-center"><FileText className="h-12 w-12 text-blue-500 mx-auto mb-3" /><p className="text-sm font-medium text-blue-700">Drop PDF files here</p><p className="text-xs text-blue-500 mt-1">Release to add files</p></div>
          </div>
        )}
      </div>
      <PdfToPptProgress />
      {pendingPasswordFile && <PdfToPptPasswordDialog fileId={pendingPasswordFile.id} fileName={pendingPasswordFile.name} onClose={() => {}} />}
    </div>
  )
}
