// ============================================================
// HTML to PDF - Top Toolbar
// ============================================================


import {
  Upload,
  Clipboard,
  FileCode,
  Download,
  XCircle,
  Settings,
  RotateCcw,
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
import { useHtmlToPdfStore } from "@/store/htmlToPdfStore"
import { useHtmlEditor } from "@/hooks/useHtmlEditor"
import { useHtmlRenderer } from "@/hooks/useHtmlRenderer"

export default function HtmlToolbar() {
  const toggleSettings = useHtmlToPdfStore((s) => s.actions.toggleSettings)
  const showSettings = useHtmlToPdfStore((s) => s.showSettings)
  const clearProject = useHtmlToPdfStore((s) => s.actions.clearProject)
  const error = useHtmlToPdfStore((s) => s.error)
  const clearError = useHtmlToPdfStore((s) => s.actions.clearError)

  const { openHtmlPicker, openZipPicker, pasteHtml } = useHtmlEditor()
  const { startConversion, cancelConversion, isConverting, canConvert } = useHtmlRenderer()
  const cancelGuarded = useCancelGuard(isConverting)

  return (
    <TooltipProvider>
      <div className="bg-card border-b border-border px-4 py-2">
        <div className="flex items-center gap-2">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="outline" size="sm" onClick={openHtmlPicker}>
                <Upload className="h-4 w-4 mr-1.5" />
                Open HTML
              </Button>
            </TooltipTrigger>
            <TooltipContent>Open HTML/HTM file</TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="outline" size="sm" onClick={pasteHtml}>
                <Clipboard className="h-4 w-4 mr-1.5" />
                Paste
              </Button>
            </TooltipTrigger>
            <TooltipContent>Paste HTML from clipboard</TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="outline" size="sm" onClick={openZipPicker}>
                <FileCode className="h-4 w-4 mr-1.5" />
                ZIP
              </Button>
            </TooltipTrigger>
            <TooltipContent>Upload ZIP website</TooltipContent>
          </Tooltip>

          <Separator orientation="vertical" className="h-6 mx-1" />

          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="outline" size="sm" onClick={clearProject}>
                <RotateCcw className="h-4 w-4 mr-1.5" />
                Clear
              </Button>
            </TooltipTrigger>
            <TooltipContent>Clear all content</TooltipContent>
          </Tooltip>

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
            <TooltipContent>Page & render settings</TooltipContent>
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
              <TooltipContent>Cancel rendering</TooltipContent>
            </Tooltip>
          ) : (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  size="sm"
                  onClick={startConversion}
                  disabled={!canConvert}
                  className="bg-purple-600 hover:bg-purple-700 text-white"
                >
                  <Download className="h-4 w-4 mr-1.5" />
                  Generate PDF
                </Button>
              </TooltipTrigger>
              <TooltipContent>Generate PDF (Ctrl+Enter)</TooltipContent>
            </Tooltip>
          )}
        </div>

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
