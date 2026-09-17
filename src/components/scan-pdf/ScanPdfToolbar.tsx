// ============================================================
// Scan to PDF - Toolbar Component
// ============================================================

import {
  Camera,
  Upload,
  RotateCcw,
  RotateCw,
  Trash2,
  Copy,
  Settings,
  Download,
  FileText,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { useScanPdf } from "@/hooks/useScanPdf"
import { useCapture } from "@/hooks/useCapture"

interface ScanPdfToolbarProps {
  onToggleSidebar: () => void
  showSidebar: boolean
}

export function ScanPdfToolbar({
  onToggleSidebar: _onToggleSidebar,
  showSidebar: _showSidebar,
}: ScanPdfToolbarProps) {
  const {
    hasPages: _hasPages,
    hasSelection,
    selectedPageIds,
    canProcess: _canProcess,
    isProcessing: _isProcessing,
    lastResult,
    showSettings: _showSettings,
    showCamera,
    rotateSelected,
    deleteSelected,
    duplicatePage,
    toggleSettings,
    toggleCamera,
    toggleOcrPanel,
    startProcessing: _startProcessing,
    downloadResult,
    clearPages: _clearPages,
  } = useScanPdf()

  const { triggerFileInput, handleFileInputChange, fileInputRef } = useCapture()

  return (
    <div className="border-b border-border bg-background px-4 py-2 flex items-center gap-2 flex-wrap">
      {/* Left: Navigation & Upload */}
      <div className="flex items-center gap-1">
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant={showCamera ? "default" : "outline"}
                size="sm"
                onClick={toggleCamera}
                className="gap-1.5"
              >
                <Camera className="w-4 h-4" />
                <span className="hidden sm:inline">Camera</span>
              </Button>
            </TooltipTrigger>
            <TooltipContent>Toggle camera view</TooltipContent>
          </Tooltip>
        </TooltipProvider>

        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                onClick={triggerFileInput}
                className="gap-1.5"
              >
                <Upload className="w-4 h-4" />
                <span className="hidden sm:inline">Upload</span>
              </Button>
            </TooltipTrigger>
            <TooltipContent>Upload images (Ctrl+O)</TooltipContent>
          </Tooltip>
        </TooltipProvider>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          onChange={handleFileInputChange}
          className="hidden"
        />
      </div>

      <Separator orientation="vertical" className="h-6" />

      {/* Center: Page Operations */}
      <div className="flex items-center gap-1">
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                onClick={() => rotateSelected(-90)}
                disabled={!hasSelection}
                className="gap-1.5"
              >
                <RotateCcw className="w-4 h-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Rotate Left (Ctrl+R)</TooltipContent>
          </Tooltip>
        </TooltipProvider>

        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                onClick={() => rotateSelected(90)}
                disabled={!hasSelection}
                className="gap-1.5"
              >
                <RotateCw className="w-4 h-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Rotate Right</TooltipContent>
          </Tooltip>
        </TooltipProvider>

        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  if (selectedPageIds.length === 1) {
                    duplicatePage(selectedPageIds[0])
                  }
                }}
                disabled={selectedPageIds.length !== 1}
                className="gap-1.5"
              >
                <Copy className="w-4 h-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Duplicate Page</TooltipContent>
          </Tooltip>
        </TooltipProvider>

        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                onClick={deleteSelected}
                disabled={!hasSelection}
                className="gap-1.5 text-destructive hover:text-destructive"
              >
                <Trash2 className="w-4 h-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Delete Selected (Del)</TooltipContent>
          </Tooltip>
        </TooltipProvider>
      </div>

      <Separator orientation="vertical" className="h-6" />

      {/* Right: Tools */}
      <div className="flex items-center gap-1">
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                onClick={toggleOcrPanel}
                className="gap-1.5"
              >
                <FileText className="w-4 h-4" />
                <span className="hidden sm:inline">OCR</span>
              </Button>
            </TooltipTrigger>
            <TooltipContent>OCR Settings (Ctrl+Shift+O)</TooltipContent>
          </Tooltip>
        </TooltipProvider>

        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                onClick={toggleSettings}
                className="gap-1.5"
              >
                <Settings className="w-4 h-4" />
                <span className="hidden sm:inline">Settings</span>
              </Button>
            </TooltipTrigger>
            <TooltipContent>Output Settings</TooltipContent>
          </Tooltip>
        </TooltipProvider>

        {lastResult && (
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="default"
                  size="sm"
                  onClick={() => downloadResult()}
                  className="gap-1.5"
                >
                  <Download className="w-4 h-4" />
                  <span className="hidden sm:inline">Download PDF</span>
                </Button>
              </TooltipTrigger>
              <TooltipContent>Download PDF (Ctrl+S)</TooltipContent>
            </Tooltip>
          </TooltipProvider>
        )}
      </div>
    </div>
  )
}
