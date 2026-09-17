// ============================================================
// PDF Forms - Top Toolbar
// ============================================================

import { useCallback } from "react"
import { Button } from "@/components/ui/button"
import {
  ChevronLeft,
  Undo2,
  Redo2,
  Download,
  ZoomIn,
  ZoomOut,
  ChevronRight,
  PanelLeftClose,
  PanelLeftOpen,
  Eye,
  Edit3,
  PenTool,
  Check,
  X,
  Loader2,
  Sun,
  Moon,
} from "lucide-react"
import { usePDFFormsStore } from "@/store/pdfFormsStore"
import type { EditorMode, ExportMode } from "@/types/pdfForms"

interface PDFFormsToolbarProps {
  onCancel: () => void
  onExport: (mode: ExportMode) => void
  onTogglePreview: () => void
}

export function PDFFormsToolbar({
  onCancel,
  onExport,
  onTogglePreview,
}: PDFFormsToolbarProps) {
  const {
    currentPage,
    numPages,
    zoom,
    editorMode,
    viewMode,
    sidebarOpen,
    themeMode,
    canUndo,
    canRedo,
    isExporting,
    validationErrors,
    showValidationErrors,
    actions,
  } = usePDFFormsStore()

  const handleModeChange = useCallback(
    (mode: EditorMode) => {
      actions.setEditorMode(mode)
    },
    [actions]
  )

  return (
    <div className="h-12 flex items-center px-4 gap-3 bg-white border-b border-gray-200 shrink-0 z-20">
      {/* Left: Back + Sidebar Toggle */}
      <div className="flex items-center gap-2">
        <Button
          variant="ghost"
          size="sm"
          onClick={onCancel}
          className="gap-1 h-8 text-gray-600 hover:text-gray-900 text-xs font-medium"
        >
          <ChevronLeft className="w-4 h-4" /> Back
        </Button>
        <div className="h-5 w-px bg-gray-200" />
        <Button
          variant="ghost"
          size="icon"
          onClick={actions.toggleSidebar}
          className="w-8 h-8 text-gray-500 hover:text-gray-700"
        >
          {sidebarOpen ? (
            <PanelLeftClose className="w-4 h-4" />
          ) : (
            <PanelLeftOpen className="w-4 h-4" />
          )}
        </Button>
      </div>

      {/* Mode Toggle */}
      <div className="flex items-center bg-gray-100 rounded-lg p-0.5">
        <button
          onClick={() => handleModeChange("fill")}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-all ${
            editorMode === "fill"
              ? "bg-white text-gray-900 shadow-sm"
              : "text-gray-500 hover:text-gray-700"
          }`}
        >
          <PenTool className="w-3.5 h-3.5" />
          Fill
        </button>
        <button
          onClick={() => handleModeChange("edit")}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-all ${
            editorMode === "edit"
              ? "bg-white text-gray-900 shadow-sm"
              : "text-gray-500 hover:text-gray-700"
          }`}
        >
          <Edit3 className="w-3.5 h-3.5" />
          Edit
        </button>
        <button
          onClick={() => handleModeChange("create")}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-all ${
            editorMode === "create"
              ? "bg-white text-gray-900 shadow-sm"
              : "text-gray-500 hover:text-gray-700"
          }`}
        >
          <Check className="w-3.5 h-3.5" />
          Create
        </button>
      </div>

      <div className="h-5 w-px bg-gray-200" />

      {/* Undo/Redo */}
      <div className="flex items-center gap-0.5">
        <Button
          variant="ghost"
          size="icon"
          className="w-8 h-8 text-gray-400 hover:text-gray-600"
          onClick={actions.undo}
          disabled={!canUndo}
          title="Undo (Ctrl+Z)"
        >
          <Undo2 className="w-4 h-4" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="w-8 h-8 text-gray-400 hover:text-gray-600"
          onClick={actions.redo}
          disabled={!canRedo}
          title="Redo (Ctrl+Y)"
        >
          <Redo2 className="w-4 h-4" />
        </Button>
      </div>

      <div className="flex-1" />

      {/* Validation Status */}
      {validationErrors.length > 0 && (
        <button
          onClick={() => actions.setShowValidationErrors(!showValidationErrors)}
          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10px] font-semibold ${
            showValidationErrors
              ? "bg-red-100 text-red-600"
              : "bg-red-50 text-red-500 hover:bg-red-100"
          }`}
        >
          <X className="w-3 h-3" />
          {validationErrors.length} errors
        </button>
      )}

      {/* Preview Toggle */}
      <Button
        variant="ghost"
        size="sm"
        onClick={onTogglePreview}
        className={`h-8 text-xs gap-1.5 ${
          viewMode === "preview"
            ? "bg-blue-50 text-blue-600"
            : "text-gray-500 hover:text-gray-700"
        }`}
      >
        <Eye className="w-3.5 h-3.5" />
        Preview
      </Button>

      <div className="h-5 w-px bg-gray-200" />

      {/* Theme Toggle */}
      <Button
        variant="ghost"
        size="icon"
        className="w-8 h-8 text-gray-400 hover:text-gray-600"
        onClick={() =>
          actions.setThemeMode(themeMode === "light" ? "dark" : "light")
        }
        title="Toggle Theme"
      >
        {themeMode === "light" ? (
          <Moon className="w-4 h-4" />
        ) : (
          <Sun className="w-4 h-4" />
        )}
      </Button>

      <div className="h-5 w-px bg-gray-200" />

      {/* Zoom */}
      <div className="flex items-center gap-0.5">
        <Button
          variant="ghost"
          size="icon"
          className="w-7 h-7 text-gray-400 hover:text-gray-600"
          onClick={actions.zoomOut}
        >
          <ZoomOut className="w-3.5 h-3.5" />
        </Button>
        <span className="text-[11px] font-semibold w-10 text-center text-gray-600 select-none">
          {Math.round(zoom * 100)}%
        </span>
        <Button
          variant="ghost"
          size="icon"
          className="w-7 h-7 text-gray-400 hover:text-gray-600"
          onClick={actions.zoomIn}
        >
          <ZoomIn className="w-3.5 h-3.5" />
        </Button>
      </div>

      <div className="h-5 w-px bg-gray-200" />

      {/* Page Nav */}
      <div className="flex items-center gap-0.5">
        <Button
          variant="ghost"
          size="icon"
          className="w-7 h-7 text-gray-400 hover:text-gray-600"
          disabled={currentPage <= 1}
          onClick={() => actions.setCurrentPage(currentPage - 1)}
        >
          <ChevronLeft className="w-3.5 h-3.5" />
        </Button>
        <span className="text-[11px] font-semibold w-14 text-center text-gray-600 select-none">
          {currentPage} / {numPages}
        </span>
        <Button
          variant="ghost"
          size="icon"
          className="w-7 h-7 text-gray-400 hover:text-gray-600"
          disabled={currentPage >= numPages}
          onClick={() => actions.setCurrentPage(currentPage + 1)}
        >
          <ChevronRight className="w-3.5 h-3.5" />
        </Button>
      </div>

      <div className="h-5 w-px bg-gray-200" />

      {/* Export */}
      <div className="flex items-center gap-1">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => onExport("interactive")}
          disabled={isExporting}
          className="h-8 text-xs gap-1.5 text-gray-500 hover:text-gray-700"
        >
          {isExporting ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Download className="w-3.5 h-3.5" />
          )}
          Export
        </Button>
      </div>
    </div>
  )
}
