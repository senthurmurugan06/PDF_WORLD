// ============================================================
// Scan to PDF - Sidebar Component
// ============================================================

import {
  FileText,
  Clock,
  Trash2,
  CheckCircle,
  AlertCircle,
  Loader2,
  SkipForward,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Separator } from "@/components/ui/separator"
import { useScanPdf } from "@/hooks/useScanPdf"
import { useScanPdfStore } from "@/store/scanPdfStore"

interface ScanPdfSidebarProps {
  isVisible: boolean
}

export function ScanPdfSidebar({ isVisible }: ScanPdfSidebarProps) {
  const {
    pages,
    activePageId,
    hasPages: _hasPages,
    setActivePage,
    removePage,
  } = useScanPdf()

  const history = useScanPdfStore((s) => s.history)

  if (!isVisible) return null

  return (
    <div className="w-64 border-r border-border bg-muted/30 flex flex-col">
      {/* Document Queue */}
      <div className="p-3 border-b border-border">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-sm font-semibold flex items-center gap-2">
            <FileText className="w-4 h-4" />
            Document Queue
          </h3>
          <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded-full">
            {pages.length}
          </span>
        </div>
      </div>

      {/* Page List */}
      <ScrollArea className="flex-1">
        {pages.length === 0 ? (
          <div className="p-4 text-center">
            <FileText className="w-8 h-8 mx-auto mb-2 text-muted-foreground/50" />
            <p className="text-xs text-muted-foreground">
              No pages captured yet.
              <br />
              Use the camera or upload images to start scanning.
            </p>
          </div>
        ) : (
          <div className="p-2 space-y-1">
            {pages.map((page, idx) => (
              <div
                key={page.id}
                className={`flex items-center gap-2 p-2 rounded-lg cursor-pointer transition-colors ${
                  activePageId === page.id
                    ? "bg-primary/10 border border-primary/20"
                    : "hover:bg-muted"
                }`}
                onClick={() => setActivePage(page.id)}
              >
                {/* Thumbnail */}
                <div className="w-10 h-12 rounded border overflow-hidden bg-muted flex-shrink-0">
                  <img
                    src={page.thumbnail}
                    alt={`Page ${idx + 1}`}
                    className="w-full h-full object-cover"
                  />
                </div>

                {/* Info */}
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium truncate">Page {idx + 1}</p>
                  <div className="flex items-center gap-1">
                    <OcrStatusIcon status={page.ocrStatus} />
                    <span className="text-[10px] text-muted-foreground">
                      {page.source === "camera" ? "Camera" : "Upload"}
                    </span>
                  </div>
                </div>

                {/* Delete */}
                <Button
                  variant="ghost"
                  size="icon"
                  className="w-6 h-6 opacity-0 group-hover:opacity-100 hover:text-destructive"
                  onClick={(e) => {
                    e.stopPropagation()
                    removePage(page.id)
                  }}
                >
                  <Trash2 className="w-3 h-3" />
                </Button>
              </div>
            ))}
          </div>
        )}
      </ScrollArea>

      {/* Recent Scans History */}
      {history.length > 0 && (
        <>
          <Separator />
          <div className="p-3">
            <h3 className="text-sm font-semibold flex items-center gap-2 mb-2">
              <Clock className="w-4 h-4" />
              Recent Scans
            </h3>
            <div className="space-y-1">
              {history.slice(0, 3).map((entry) => (
                <div
                  key={entry.id}
                  className="text-xs p-2 rounded bg-muted/50"
                >
                  <p className="font-medium truncate">{entry.documentName}</p>
                  <p className="text-muted-foreground">
                    {entry.pageCount} page{entry.pageCount !== 1 ? "s" : ""}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  )
}

function OcrStatusIcon({ status }: { status: string }) {
  switch (status) {
    case "done":
      return <CheckCircle className="w-3 h-3 text-green-500" />
    case "running":
      return <Loader2 className="w-3 h-3 text-blue-500 animate-spin" />
    case "error":
      return <AlertCircle className="w-3 h-3 text-red-500" />
    case "skipped":
      return <SkipForward className="w-3 h-3 text-muted-foreground" />
    default:
      return null
  }
}
