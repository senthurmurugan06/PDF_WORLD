// ============================================================
// JPG to PDF - Preview Modal (PDF Preview before download)
// ============================================================

import { X, Download, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useJPGToPdfStore } from "@/store/jpgToPdfStore"
import { usePdfGenerator } from "@/hooks/usePdfGenerator"

export function PdfPreviewModal() {
  const isPreviewOpen = useJPGToPdfStore((s) => s.isPreviewOpen)
  const actions = useJPGToPdfStore((s) => s.actions)
  const { generatedPdfUrl, download, isGenerating } = usePdfGenerator()

  if (!isPreviewOpen) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="relative w-full h-full max-w-6xl mx-4 my-4 bg-white rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b shrink-0">
          <h2 className="text-lg font-semibold">PDF Preview</h2>
          <div className="flex items-center gap-3">
            <Button
              size="sm"
              className="gap-2 bg-red-600 hover:bg-red-700 text-white"
              onClick={() => download()}
            >
              <Download className="h-4 w-4" />
              Download PDF
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => actions.setPreviewOpen(false)}
            >
              <X className="h-5 w-5" />
            </Button>
          </div>
        </div>

        {/* PDF Viewer */}
        <div className="flex-1 overflow-hidden">
          {isGenerating ? (
            <div className="flex items-center justify-center h-full">
              <div className="text-center">
                <Loader2 className="h-10 w-10 animate-spin text-red-600 mx-auto mb-4" />
                <p className="text-sm text-muted-foreground">Generating preview...</p>
              </div>
            </div>
          ) : generatedPdfUrl ? (
            <iframe
              src={generatedPdfUrl}
              className="w-full h-full border-0"
              title="PDF Preview"
            />
          ) : (
            <div className="flex items-center justify-center h-full">
              <p className="text-sm text-muted-foreground">No preview available</p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
