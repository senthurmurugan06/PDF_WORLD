// ============================================================
// PPT to PDF - Top Toolbar
// ============================================================


import {
  Upload,
  RotateCcw,
  Settings,
  Download,
  XCircle,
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
import { usePptToPdfStore } from "@/store/pptToPdfStore"
import { usePresentationUpload } from "@/hooks/usePresentationUpload"
import { useConversionQueue } from "@/hooks/useConversionQueue"

export default function PptToPdfToolbar() {
  const presentations = usePptToPdfStore((s) => s.presentations)
  const clearPresentations = usePptToPdfStore((s) => s.actions.clearPresentations)
  const toggleSettings = usePptToPdfStore((s) => s.actions.toggleSettings)
  const showSettings = usePptToPdfStore((s) => s.showSettings)
  const error = usePptToPdfStore((s) => s.error)
  const clearError = usePptToPdfStore((s) => s.actions.clearError)

  const { openFilePicker } = usePresentationUpload()
  const { startConversion, cancelConversion, isConverting, canConvert } = useConversionQueue()
  const cancelGuarded = useCancelGuard(isConverting)

  return (
    <TooltipProvider>
      <div className="bg-card border-b border-border px-4 py-2">
        <div className="flex items-center gap-2">
          {/* File actions */}
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="outline" size="sm" onClick={openFilePicker}>
                <Upload className="h-4 w-4 mr-1.5" />
                Add Files
              </Button>
            </TooltipTrigger>
            <TooltipContent>Add PPT/PPTX files</TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                onClick={clearPresentations}
                disabled={presentations.length === 0}
              >
                <RotateCcw className="h-4 w-4 mr-1.5" />
                Clear All
              </Button>
            </TooltipTrigger>
            <TooltipContent>Clear all files</TooltipContent>
          </Tooltip>

          <Separator orientation="vertical" className="h-6 mx-1" />

          {/* Settings */}
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant={showSettings ? "secondary" : "outline"}
                size="sm"
                onClick={toggleSettings}
              >
                <Settings className="h-4 w-4 mr-1.5" />
                Settings
              </Button>
            </TooltipTrigger>
            <TooltipContent>Conversion settings</TooltipContent>
          </Tooltip>

          <div className="flex-1" />

          {/* Convert / Cancel */}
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
                <Button
                  size="sm"
                  onClick={startConversion}
                  disabled={!canConvert}
                  className="bg-blue-600 hover:bg-blue-700 text-white"
                >
                  <Download className="h-4 w-4 mr-1.5" />
                  Convert
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                {!canConvert && presentations.length === 0
                  ? "Upload PPT/PPTX files first"
                  : !canConvert && presentations.some((p) => p.status === "loading")
                  ? "Files still loading, please wait..."
                  : !canConvert && presentations.every((p) => p.status === "error")
                  ? "All files failed to load — check file format"
                  : "Convert to PDF (Ctrl+Enter)"}
              </TooltipContent>
            </Tooltip>
          )}
        </div>

        {/* Error Banner */}
        {error && (
          <div className="mt-2 p-2 bg-red-50 border border-red-200 rounded text-sm text-red-700 flex items-center justify-between">
            <span>{error}</span>
            <Button variant="ghost" size="sm" onClick={clearError} className="h-6 px-2">
              Dismiss
            </Button>
          </div>
        )}
      </div>
    </TooltipProvider>
  )
}
