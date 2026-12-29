// ============================================================
// Excel to PDF - Top Toolbar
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
import { useExcelToPdfStore } from "@/store/excelToPdfStore"
import { useWorkbookUpload } from "@/hooks/useWorkbookUpload"
import { useSpreadsheetConversion } from "@/hooks/useSpreadsheetConversion"

export default function ExcelToolbar() {
  const workbooks = useExcelToPdfStore((s) => s.workbooks)
  const clearWorkbooks = useExcelToPdfStore((s) => s.actions.clearWorkbooks)
  const toggleSettings = useExcelToPdfStore((s) => s.actions.toggleSettings)
  const showSettings = useExcelToPdfStore((s) => s.showSettings)
  const error = useExcelToPdfStore((s) => s.error)
  const clearError = useExcelToPdfStore((s) => s.actions.clearError)

  const { openFilePicker } = useWorkbookUpload()
  const { startConversion, cancelConversion, isConverting, canConvert } = useSpreadsheetConversion()
  const cancelGuarded = useCancelGuard(isConverting)

  return (
    <TooltipProvider>
      <div className="bg-card border-b border-border px-4 py-2">
        <div className="flex items-center gap-2">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="outline" size="sm" onClick={openFilePicker}>
                <Upload className="h-4 w-4 mr-1.5" />
                Add Files
              </Button>
            </TooltipTrigger>
            <TooltipContent>Add Excel/CSV files</TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                onClick={clearWorkbooks}
                disabled={workbooks.length === 0}
              >
                <RotateCcw className="h-4 w-4 mr-1.5" />
                Clear All
              </Button>
            </TooltipTrigger>
            <TooltipContent>Clear all files</TooltipContent>
          </Tooltip>

          <Separator orientation="vertical" className="h-6 mx-1" />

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
                  className="bg-green-600 hover:bg-green-700 text-white"
                >
                  <Download className="h-4 w-4 mr-1.5" />
                  Convert
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                {!canConvert && workbooks.length === 0
                  ? "Upload files first"
                  : !canConvert && workbooks.some((wb) => wb.status === "loading")
                  ? "Files still loading..."
                  : !canConvert && workbooks.every((wb) => wb.status === "error")
                  ? "All files failed — check format"
                  : "Convert to PDF (Ctrl+Enter)"}
              </TooltipContent>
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
