// ============================================================
// PDF to Image - Top Toolbar
// ============================================================


import {
  Upload,
  RotateCcw,
  Settings,
  Download,
  XCircle,
  Grid3X3,
  List,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { useCancelGuard } from "@/hooks/useCancelGuard"
import { Separator } from "@/components/ui/separator"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { usePdfToImageStore } from "@/store/pdfToImageStore"
import { usePdfUpload } from "@/hooks/usePdfUpload"
import { usePdfImageConversion } from "@/hooks/usePdfImageConversion"

export default function PdfToImageToolbar() {
  const files = usePdfToImageStore((s) => s.files)
  const clearFiles = usePdfToImageStore((s) => s.actions.clearFiles)
  const toggleSettings = usePdfToImageStore((s) => s.actions.toggleSettings)
  const showSettings = usePdfToImageStore((s) => s.showSettings)
  const viewMode = usePdfToImageStore((s) => s.viewMode)
  const setViewMode = usePdfToImageStore((s) => s.actions.setViewMode)
  const error = usePdfToImageStore((s) => s.error)
  const clearError = usePdfToImageStore((s) => s.actions.clearError)

  const { openFilePicker } = usePdfUpload()
  const { startConversion, cancelConversion, isConverting, canConvert } = usePdfImageConversion()
  const cancelGuarded = useCancelGuard(isConverting)

  return (
    <TooltipProvider>
      <div className="bg-card border-b border-border px-4 py-2">
        <div className="flex items-center gap-2">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="outline" size="sm" onClick={openFilePicker}>
                <Upload className="h-4 w-4 mr-1.5" />
                Add PDF
              </Button>
            </TooltipTrigger>
            <TooltipContent>Upload PDF files</TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="outline" size="sm" onClick={clearFiles} disabled={files.length === 0}>
                <RotateCcw className="h-4 w-4 mr-1.5" />
                Clear
              </Button>
            </TooltipTrigger>
            <TooltipContent>Clear all files</TooltipContent>
          </Tooltip>

          <Separator orientation="vertical" className="h-6 mx-1" />

          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant={viewMode === "grid" ? "secondary" : "ghost"} size="sm" className="h-8 w-8 p-0" onClick={() => setViewMode("grid")}>
                <Grid3X3 className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Grid view</TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant={viewMode === "list" ? "secondary" : "ghost"} size="sm" className="h-8 w-8 p-0" onClick={() => setViewMode("list")}>
                <List className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>List view</TooltipContent>
          </Tooltip>

          <Separator orientation="vertical" className="h-6 mx-1" />

          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant={showSettings ? "secondary" : "outline"} size="sm" onClick={toggleSettings}>
                <Settings className="h-4 w-4 mr-1.5" />
                Settings
              </Button>
            </TooltipTrigger>
            <TooltipContent>Output settings</TooltipContent>
          </Tooltip>

          <div className="flex-1" />

          {isConverting ? (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="destructive" size="sm" onClick={cancelConversion} disabled={cancelGuarded}>
                  <XCircle className="h-4 w-4 mr-1.5" />
                  Cancel
                </Button>
              </TooltipTrigger>
              <TooltipContent>Cancel conversion</TooltipContent>
            </Tooltip>
          ) : (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button size="sm" onClick={startConversion} disabled={!canConvert} className="bg-blue-600 hover:bg-blue-700 text-white">
                  <Download className="h-4 w-4 mr-1.5" />
                  Convert
                </Button>
              </TooltipTrigger>
              <TooltipContent>Convert to images (Ctrl+Enter)</TooltipContent>
            </Tooltip>
          )}
        </div>

        {error && (
          <div className="mt-2 p-2 bg-red-50 border border-red-200 rounded text-sm text-red-700 flex items-center justify-between">
            <span>{error}</span>
            <Button variant="ghost" size="sm" onClick={clearError} className="h-6 px-2">Dismiss</Button>
          </div>
        )}
      </div>
    </TooltipProvider>
  )
}
