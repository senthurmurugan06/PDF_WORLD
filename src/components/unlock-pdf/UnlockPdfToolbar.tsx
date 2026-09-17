// ============================================================
// Unlock PDF - Toolbar Component
// ============================================================

import { Button } from "@/components/ui/button"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import {
  Menu,
  Upload,
  Unlock,
  Download,
  Settings,
  Grid3X3,
  Eye,
  X,
} from "lucide-react"

interface UnlockPdfToolbarProps {
  showSidebar: boolean
  onToggleSidebar: () => void
  onUpload: () => void
  onUnlock: () => void
  onDownload: () => void
  onToggleSettings: () => void
  onToggleViewMode: () => void
  viewMode: "grid" | "preview"
  hasFiles: boolean
  canUnlock: boolean
  isProcessing: boolean
  allCompleted: boolean
  onCancel: () => void
}

export function UnlockPdfToolbar({
  showSidebar,
  onToggleSidebar,
  onUpload,
  onUnlock,
  onDownload,
  onToggleSettings,
  onToggleViewMode,
  viewMode,
  hasFiles,
  canUnlock,
  isProcessing,
  allCompleted,
  onCancel,
}: UnlockPdfToolbarProps) {
  return (
    <TooltipProvider delayDuration={300}>
      <div className="flex items-center justify-between border-b border-border bg-background px-4 py-2">
        <div className="flex items-center gap-2">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                onClick={onToggleSidebar}
                aria-label={showSidebar ? "Hide sidebar" : "Show sidebar"}
              >
                <Menu className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Toggle sidebar</TooltipContent>
          </Tooltip>

          <div className="h-6 w-px bg-border" />

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                onClick={onUpload}
                aria-label="Upload PDF"
              >
                <Upload className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Upload PDF (Ctrl+O)</TooltipContent>
          </Tooltip>

          {hasFiles && (
            <>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={onToggleViewMode}
                    aria-label={
                      viewMode === "grid"
                        ? "Switch to preview"
                        : "Switch to grid"
                    }
                  >
                    {viewMode === "grid" ? (
                      <Eye className="h-4 w-4" />
                    ) : (
                      <Grid3X3 className="h-4 w-4" />
                    )}
                  </Button>
                </TooltipTrigger>
                <TooltipContent>
                  {viewMode === "grid"
                    ? "Preview mode"
                    : "Grid mode"}
                </TooltipContent>
              </Tooltip>

              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={onToggleSettings}
                    aria-label="Settings"
                  >
                    <Settings className="h-4 w-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Export settings</TooltipContent>
              </Tooltip>
            </>
          )}
        </div>

        <div className="flex items-center gap-2">
          {hasFiles && (
            <>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={onUpload}
                  >
                    <Upload className="mr-2 h-3 w-3" />
                    Add Files
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Add more PDF files</TooltipContent>
              </Tooltip>

              {canUnlock && (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="default"
                      size="sm"
                      onClick={onUnlock}
                      disabled={isProcessing}
                    >
                      <Unlock className="mr-2 h-3 w-3" />
                      {isProcessing ? "Unlocking..." : "Unlock"}
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>Unlock PDF (Ctrl+U)</TooltipContent>
                </Tooltip>
              )}

              {allCompleted && (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={onDownload}
                    >
                      <Download className="mr-2 h-3 w-3" />
                      Download
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>Download all (Ctrl+S)</TooltipContent>
                </Tooltip>
              )}

              {isProcessing && (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="destructive"
                      size="icon"
                      onClick={onCancel}
                      className="h-8 w-8"
                    >
                      <X className="h-3 w-3" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>Cancel processing</TooltipContent>
                </Tooltip>
              )}
            </>
          )}
        </div>
      </div>
    </TooltipProvider>
  )
}
