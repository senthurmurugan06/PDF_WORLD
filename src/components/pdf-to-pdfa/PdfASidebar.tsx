// ============================================================
// PDF to PDF/A - Left Sidebar
// ============================================================

import { useState } from "react"
import { FileText, X, Eye, CheckSquare, Square, AlertCircle, Loader2, Image, GripVertical, Copy, Lock, Shield, CheckCircle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { usePdfAToPdfStore } from "@/store/pdfAToPdfStore"
import { usePdfAUpload } from "@/hooks/usePdfAUpload"
import { usePdfAPreview } from "@/hooks/usePdfAPreview"
import { formatFileSize } from "@/lib/pdfUtils"

export default function PdfASidebar() {
  const files = usePdfAToPdfStore((s) => s.files)
  const selectedFileIds = usePdfAToPdfStore((s) => s.selectedFileIds)
  const removeFile = usePdfAToPdfStore((s) => s.actions.removeFile)
  const moveFile = usePdfAToPdfStore((s) => s.actions.moveFile)
  const toggleFileSelect = usePdfAToPdfStore((s) => s.actions.toggleFileSelect)
  const selectAll = usePdfAToPdfStore((s) => s.actions.selectAll)
  const deselectAll = usePdfAToPdfStore((s) => s.actions.deselectAll)
  const duplicateFile = usePdfAToPdfStore((s) => s.actions.duplicateFile)
  const togglePageSelection = usePdfAToPdfStore((s) => s.actions.togglePageSelection)
  const { openFilePicker, handleDrop, handleDragOver } = usePdfAUpload()
  const { openPreview } = usePdfAPreview()
  const [dragFileIndex, setDragFileIndex] = useState<number | null>(null)
  const [dragOverFileIndex, setDragOverFileIndex] = useState<number | null>(null)

  const allLoaded = files.filter((f) => f.status === "loaded" || f.status === "validated")
  const allSelected = allLoaded.length > 0 && selectedFileIds.length === allLoaded.length

  const getStatusIcon = (file: typeof files[0]) => {
    if (file.status === "loading") return <Loader2 className="h-5 w-5 text-blue-500 animate-spin" />
    if (file.status === "error") return <AlertCircle className="h-5 w-5 text-red-500" />
    if (file.status === "pending") return <Lock className="h-5 w-5 text-yellow-500" />
    if (file.status === "validating") return <Loader2 className="h-5 w-5 text-purple-500 animate-spin" />
    if (file.status === "validated") {
      if (file.validationReport?.isValid) return <CheckCircle className="h-5 w-5 text-green-500" />
      return <Shield className="h-5 w-5 text-orange-500" />
    }
    return <FileText className="h-5 w-5 text-red-500" />
  }

  return (
    <div className="w-64 border-r border-border bg-card flex flex-col h-full overflow-hidden" onDrop={handleDrop} onDragOver={handleDragOver}>
      <div className="p-3 border-b border-border">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-sm font-medium">PDF Files</h3>
          <span className="text-xs text-muted-foreground">{files.length} file{files.length !== 1 ? "s" : ""}</span>
        </div>
        <div className="flex gap-1">
          <Button variant="outline" size="sm" className="flex-1 h-7 text-xs" onClick={openFilePicker}>+ Add PDF</Button>
          <Button variant="outline" size="sm" className="h-7 text-xs" onClick={allSelected ? deselectAll : selectAll} disabled={allLoaded.length === 0}>{allSelected ? "Deselect" : "Select All"}</Button>
        </div>
      </div>
      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        {files.length === 0 && <div className="text-center py-8 text-muted-foreground text-xs"><p>No PDFs added yet.</p><p className="mt-1">Click "Add PDF" or drag & drop files here.</p></div>}
        {files.map((file, fileIdx) => {
          const isSelected = selectedFileIds.includes(file.id)
          const isLoading = file.status === "loading" || file.status === "validating"
          const isError = file.status === "error"
          const isPending = file.status === "pending"
          return (
            <div key={file.id} className={`rounded border transition-colors ${isSelected ? "bg-blue-50 border-blue-200" : "hover:bg-muted border-transparent"} ${dragFileIndex === fileIdx ? "opacity-50" : ""} ${dragOverFileIndex === fileIdx ? "border-t-2 border-t-blue-500" : ""}`}>
              <div className="flex items-start gap-2 p-2 cursor-pointer" draggable onDragStart={(e) => { e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", `file:${fileIdx}`); setDragFileIndex(fileIdx) }} onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = "move"; setDragOverFileIndex(fileIdx) }} onDragLeave={() => setDragOverFileIndex(null)} onDrop={(e) => { e.preventDefault(); const data = e.dataTransfer.getData("text/plain"); if (data.startsWith("file:")) { const from = parseInt(data.split(":")[1], 10); if (!isNaN(from) && from !== fileIdx) moveFile(from, fileIdx) } setDragFileIndex(null); setDragOverFileIndex(null) }} onDragEnd={() => { setDragFileIndex(null); setDragOverFileIndex(null) }} onClick={() => toggleFileSelect(file.id)}>
                <div className="mt-1 shrink-0 cursor-grab active:cursor-grabbing text-muted-foreground/50 hover:text-muted-foreground"><GripVertical className="h-3.5 w-3.5" /></div>
                <div className="mt-0.5 shrink-0">{isSelected ? <CheckSquare className="h-4 w-4 text-blue-600" /> : <Square className="h-4 w-4 text-muted-foreground" />}</div>
                <div className="mt-0.5 shrink-0">{getStatusIcon(file)}</div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium truncate">{file.name}</p>
                  <p className="text-xs text-muted-foreground">{formatFileSize(file.size)}{file.pageCount > 0 && ` · ${file.pageCount} pages`}{isLoading && " · Processing..."}</p>
                  {isError && file.error && <p className="text-xs text-red-500 mt-0.5" title={file.error}>{file.error.length > 40 ? file.error.slice(0, 40) + "..." : file.error}</p>}
                  {isPending && <p className="text-xs text-yellow-600 mt-0.5">Password required</p>}
                  {file.status === "validated" && file.validationReport && (
                    <p className={`text-xs mt-0.5 ${file.validationReport.isValid ? "text-green-600" : "text-orange-600"}`}>
                      {file.validationReport.isValid ? "PDF/A Compliant" : `${file.validationReport.errors} errors, ${file.validationReport.warnings} warnings`}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                  {(file.status === "loaded" || file.status === "validated") && <>
                    <Button variant="ghost" size="sm" className="h-6 w-6 p-0" onClick={(e) => { e.stopPropagation(); openPreview(file.id) }}><Eye className="h-3.5 w-3.5" /></Button>
                    <Button variant="ghost" size="sm" className="h-6 w-6 p-0" onClick={(e) => { e.stopPropagation(); duplicateFile(file.id) }}><Copy className="h-3.5 w-3.5" /></Button>
                  </>}
                  <Button variant="ghost" size="sm" className="h-6 w-6 p-0 text-red-500 hover:text-red-600" onClick={(e) => { e.stopPropagation(); removeFile(file.id) }}><X className="h-3.5 w-3.5" /></Button>
                </div>
              </div>
              {file.status === "loaded" && file.pages.length > 0 && (
                <div className="px-2 pb-2">
                  <div className="flex items-center gap-1 text-[10px] text-muted-foreground px-1 mb-1"><Image className="h-3 w-3" /><span>Pages ({file.selectedPages.length}/{file.pageCount} selected)</span></div>
                  <div className="grid grid-cols-3 gap-1">
                    {file.pages.slice(0, 12).map((page) => (
                      <button key={page.index} className={`relative rounded border-2 overflow-hidden transition-colors ${file.selectedPages.includes(page.index) ? "border-blue-500" : "border-transparent hover:border-muted-foreground/30 opacity-50"}`} onClick={(e) => { e.stopPropagation(); togglePageSelection(file.id, page.index) }}>
                        {page.thumbnail ? <img src={page.thumbnail} alt={`Page ${page.index + 1}`} className="w-full h-auto" /> : <div className="w-full aspect-[3/4] bg-muted flex items-center justify-center text-[10px] text-muted-foreground">{page.index + 1}</div>}
                        <span className="absolute bottom-0 right-0 bg-black/60 text-white text-[8px] px-1 rounded-tl">{page.index + 1}</span>
                      </button>
                    ))}
                  </div>
                  {file.pageCount > 12 && <p className="text-[10px] text-muted-foreground text-center mt-1">+{file.pageCount - 12} more pages</p>}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
