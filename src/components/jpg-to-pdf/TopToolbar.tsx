// ============================================================
// JPG to PDF - Top Toolbar
// ============================================================

import {
  Upload,
  Plus,
  Trash2,
  RotateCcw,
  RotateCw,
  Undo2,
  Redo2,
  Download,
  Eye,
  ArrowLeft,
  Loader2,
  Scissors,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { useJPGToPdfStore } from "@/store/jpgToPdfStore"
import { usePdfGenerator } from "@/hooks/usePdfGenerator"
import { useImageEditor } from "@/hooks/useImageEditor"

interface TopToolbarProps {
  onCancel: () => void
  onUpload: () => void
}

export function TopToolbar({ onCancel, onUpload }: TopToolbarProps) {
  const images = useJPGToPdfStore((s) => s.images)
  const selectedImageIds = useJPGToPdfStore((s) => s.selectedImageIds)
  const canUndo = useJPGToPdfStore((s) => s.canUndo)
  const canRedo = useJPGToPdfStore((s) => s.canRedo)
  const isGenerating = useJPGToPdfStore((s) => s.isGenerating)
  const actions = useJPGToPdfStore((s) => s.actions)

  const { download, preview } = usePdfGenerator()
  const { rotateLeft, rotateRight } = useImageEditor()

  const hasSelection = selectedImageIds.length > 0
  const hasImages = images.length > 0

  return (
    <TooltipProvider delayDuration={300}>
      <div className="h-14 border-b bg-background flex items-center px-4 gap-2 shrink-0">
        {/* Back */}
        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="ghost" size="icon" className="h-9 w-9" onClick={onCancel}>
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Back</TooltipContent>
        </Tooltip>

        <Separator orientation="vertical" className="h-6" />

        {/* Upload */}
        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="ghost" size="icon" className="h-9 w-9" onClick={onUpload}>
              <Upload className="h-4 w-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Upload Images (Ctrl+O)</TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="ghost" size="icon" className="h-9 w-9" onClick={onUpload}>
              <Plus className="h-4 w-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Add More Images</TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="h-9 w-9"
              disabled={!hasImages}
              onClick={() => actions.clearImages()}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Clear All</TooltipContent>
        </Tooltip>

        <Separator orientation="vertical" className="h-6" />

        {/* Undo / Redo */}
        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="ghost" size="icon" className="h-9 w-9" disabled={!canUndo} onClick={() => actions.undo()}>
              <Undo2 className="h-4 w-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Undo (Ctrl+Z)</TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="ghost" size="icon" className="h-9 w-9" disabled={!canRedo} onClick={() => actions.redo()}>
              <Redo2 className="h-4 w-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Redo (Ctrl+Y)</TooltipContent>
        </Tooltip>

        <Separator orientation="vertical" className="h-6" />

        {/* Rotate */}
        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="ghost" size="icon" className="h-9 w-9" disabled={!hasSelection} onClick={rotateLeft}>
              <RotateCcw className="h-4 w-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Rotate Left</TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="ghost" size="icon" className="h-9 w-9" disabled={!hasSelection} onClick={rotateRight}>
              <RotateCw className="h-4 w-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Rotate Right</TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="h-9 w-9"
              disabled={!hasSelection}
              onClick={() => actions.bulkDelete()}
            >
              <Scissors className="h-4 w-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Delete Selected</TooltipContent>
        </Tooltip>

        {/* Spacer */}
        <div className="flex-1" />

        {/* Image count */}
        {hasImages && (
          <span className="text-xs text-muted-foreground mr-2">
            {images.length} image{images.length !== 1 ? "s" : ""}
          </span>
        )}

        {/* Preview */}
        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="outline" size="sm" className="h-9 gap-2" disabled={!hasImages} onClick={() => preview()}>
              <Eye className="h-4 w-4" />
              <span className="hidden md:inline">Preview</span>
            </Button>
          </TooltipTrigger>
          <TooltipContent>Preview PDF</TooltipContent>
        </Tooltip>

        {/* Download */}
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              size="sm"
              className="h-9 gap-2 bg-red-600 hover:bg-red-700 text-white"
              disabled={!hasImages || isGenerating}
              onClick={() => download()}
            >
              {isGenerating ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Download className="h-4 w-4" />
              )}
              <span className="hidden md:inline">Download PDF</span>
            </Button>
          </TooltipTrigger>
          <TooltipContent>Download PDF (Ctrl+S)</TooltipContent>
        </Tooltip>
      </div>
    </TooltipProvider>
  )
}
