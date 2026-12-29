// ============================================================
// PDF to PDF/A - Main Workspace
// ============================================================

import { useState, useEffect, useCallback } from "react"
import { X, FileText } from "lucide-react"
import { Button } from "@/components/ui/button"
import { usePdfAToPdfStore } from "@/store/pdfAToPdfStore"
import { usePdfAUpload } from "@/hooks/usePdfAUpload"
import { usePdfAConversion } from "@/hooks/usePdfAConversion"
import PdfAToolbar from "./PdfAToolbar"
import PdfASidebar from "./PdfASidebar"
import PdfAPreview from "./PdfAPreview"
import PdfASettings from "./PdfASettings"
import PdfAProgress from "./PdfAProgress"
import PdfAPasswordDialog from "./PdfAPasswordDialog"

interface PdfAWorkspaceProps {
  onCancel: () => void
}

export default function PdfAWorkspace({ onCancel }: PdfAWorkspaceProps) {
  const showSettings = usePdfAToPdfStore((s) => s.showSettings)
  const files = usePdfAToPdfStore((s) => s.files)
  const { handleDrop } = usePdfAUpload()
  const { startConversion, canConvert } = usePdfAConversion()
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

  // No reset-on-unmount: StrictMode simulated unmount would wipe the
  // seeded selection (Phase 53.1). Stale files are replaced on the
  // next selection and cleared on tool change (clearSeededStores).

  return (
    <div className="fixed inset-0 z-50 bg-background flex flex-col" onDragOver={onDragOver} onDragLeave={onDragLeave} onDrop={onDrop}>
      <div className="flex items-center justify-between border-b border-border px-4 py-2 bg-card">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded bg-indigo-500 flex items-center justify-center"><span className="text-white font-bold text-sm">A</span></div>
          <div>
            <h1 className="text-sm font-semibold">PDF to PDF/A</h1>
            <p className="text-xs text-muted-foreground">Convert PDFs to PDF/A compliant format for archival</p>
          </div>
        </div>
        <Button variant="outline" size="sm" onClick={onCancel}><X className="h-4 w-4 mr-1" /> Close</Button>
      </div>
      <PdfAToolbar />
      <div className="flex-1 flex overflow-hidden relative">
        <PdfASidebar />
        <PdfAPreview />
        {showSettings && <PdfASettings />}
        {isDragOver && (
          <div className="absolute inset-0 z-50 bg-indigo-500/10 border-2 border-dashed border-indigo-500 flex items-center justify-center pointer-events-none">
            <div className="bg-white rounded-xl shadow-lg p-8 text-center"><FileText className="h-12 w-12 text-indigo-500 mx-auto mb-3" /><p className="text-sm font-medium text-indigo-700">Drop PDF files here</p><p className="text-xs text-indigo-500 mt-1">Release to add files</p></div>
          </div>
        )}
      </div>
      <PdfAProgress />
      {pendingPasswordFile && <PdfAPasswordDialog fileId={pendingPasswordFile.id} fileName={pendingPasswordFile.name} onClose={() => {}} />}
    </div>
  )
}
