// ============================================================
// PPT to PDF - Left Sidebar (File List)
// ============================================================


import {
  File,
  X,
  Eye,
  CheckSquare,
  Square,
  AlertCircle,
  Loader2,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { usePptToPdfStore } from "@/store/pptToPdfStore"
import { usePresentationUpload } from "@/hooks/usePresentationUpload"
import { usePresentationPreview } from "@/hooks/usePresentationPreview"

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export default function PptLeftSidebar() {
  const presentations = usePptToPdfStore((s) => s.presentations)
  const selectedIds = usePptToPdfStore((s) => s.selectedIds)
  const removePresentation = usePptToPdfStore((s) => s.actions.removePresentation)
  const toggleSelect = usePptToPdfStore((s) => s.actions.toggleSelect)
  const selectAll = usePptToPdfStore((s) => s.actions.selectAll)
  const deselectAll = usePptToPdfStore((s) => s.actions.deselectAll)
  const { openFilePicker, handleDrop, handleDragOver } = usePresentationUpload()
  const { openPreview } = usePresentationPreview()

  const allLoaded = presentations.filter((p) => p.status === "loaded")
  const allSelected = allLoaded.length > 0 && selectedIds.length === allLoaded.length

  return (
    <div
      className="w-64 border-r border-border bg-card flex flex-col h-full overflow-hidden"
      onDrop={handleDrop}
      onDragOver={handleDragOver}
    >
      {/* Header */}
      <div className="p-3 border-b border-border">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-sm font-medium">Presentations</h3>
          <span className="text-xs text-muted-foreground">
            {presentations.length} file{presentations.length !== 1 ? "s" : ""}
          </span>
        </div>
        <div className="flex gap-1">
          <Button variant="outline" size="sm" className="flex-1 h-7 text-xs" onClick={openFilePicker}>
            + Add Files
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="h-7 text-xs"
            onClick={allSelected ? deselectAll : selectAll}
            disabled={allLoaded.length === 0}
          >
            {allSelected ? "Deselect" : "Select All"}
          </Button>
        </div>
      </div>

      {/* File List */}
      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        {presentations.length === 0 && (
          <div className="text-center py-8 text-muted-foreground text-xs">
            <p>No files added yet.</p>
            <p className="mt-1">Click "Add Files" or drag & drop PPT/PPTX files here.</p>
          </div>
        )}

        {presentations.map((file) => {
          const isSelected = selectedIds.includes(file.id)
          const isLoading = file.status === "loading"
          const isError = file.status === "error"

          return (
            <div
              key={file.id}
              className={`group flex items-start gap-2 p-2 rounded cursor-pointer transition-colors ${
                isSelected
                  ? "bg-blue-50 border border-blue-200"
                  : "hover:bg-muted border border-transparent"
              }`}
              onClick={() => toggleSelect(file.id)}
            >
              {/* Selection icon */}
              <div className="mt-0.5 shrink-0">
                {isSelected ? (
                  <CheckSquare className="h-4 w-4 text-blue-600" />
                ) : (
                  <Square className="h-4 w-4 text-muted-foreground" />
                )}
              </div>

              {/* File icon */}
              <div className="mt-0.5 shrink-0">
                {isLoading ? (
                  <Loader2 className="h-5 w-5 text-blue-500 animate-spin" />
                ) : isError ? (
                  <AlertCircle className="h-5 w-5 text-red-500" />
                ) : (
                  <File className="h-5 w-5 text-orange-500" />
                )}
              </div>

              {/* File info */}
              <div className="flex-1 min-w-0">
                <p className="text-xs font-medium truncate">{file.name}</p>
                <p className="text-xs text-muted-foreground">
                  {formatFileSize(file.size)}
                  {file.slideCount > 0 && ` · ${file.slideCount} slides`}
                  {isLoading && " · Loading..."}
                </p>
                {isError && file.error && (
                  <p className="text-xs text-red-500 mt-0.5" title={file.error}>
                    {file.error.length > 50 ? file.error.slice(0, 50) + "..." : file.error}
                  </p>
                )}
              </div>

              {/* Actions */}
              <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                {file.status === "loaded" && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-6 w-6 p-0"
                    onClick={(e) => {
                      e.stopPropagation()
                      openPreview(file.id)
                    }}
                  >
                    <Eye className="h-3.5 w-3.5" />
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-6 w-6 p-0 text-red-500 hover:text-red-600"
                  onClick={(e) => {
                    e.stopPropagation()
                    removePresentation(file.id)
                  }}
                >
                  <X className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
