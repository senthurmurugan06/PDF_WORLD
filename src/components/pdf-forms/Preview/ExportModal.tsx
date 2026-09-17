// ============================================================
// PDF Forms - Export Modal
// ============================================================

import { useCallback } from "react"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { usePDFFormsStore } from "@/store/pdfFormsStore"
import {
  getExportModeLabel,
  getExportModeDescription,
} from "@/lib/formExport"
import type { ExportMode } from "@/types/pdfForms"
import { FileText, Layers, Lock, Download, Loader2 } from "lucide-react"

interface ExportModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onExport: (mode: ExportMode) => void
}

const EXPORT_MODES: Array<{
  mode: ExportMode
  icon: any
}> = [
  { mode: "interactive", icon: FileText },
  { mode: "flattened", icon: Layers },
  { mode: "readonly", icon: Lock },
]

export function ExportModal({
  open,
  onOpenChange,
  onExport,
}: ExportModalProps) {
  const { exportOptions, isExporting, actions } = usePDFFormsStore()

  const handleExport = useCallback(() => {
    onExport(exportOptions.mode)
  }, [exportOptions.mode, onExport])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[420px]">
        <DialogHeader>
          <DialogTitle>Export PDF</DialogTitle>
        </DialogHeader>

        <div className="space-y-3 mt-4">
          {EXPORT_MODES.map(({ mode, icon: Icon }) => {
            const isActive = exportOptions.mode === mode
            return (
              <button
                key={mode}
                onClick={() => actions.setExportMode(mode)}
                className={`w-full flex items-center gap-3 p-3 rounded-lg border transition-all text-left ${
                  isActive
                    ? "border-red-300 bg-red-50 ring-1 ring-red-200"
                    : "border-gray-200 hover:border-gray-300"
                }`}
              >
                <div
                  className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                    isActive ? "bg-red-100 text-red-500" : "bg-gray-100 text-gray-400"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </div>
                <div className="flex-1">
                  <div className="text-xs font-semibold text-gray-700">
                    {getExportModeLabel(mode)}
                  </div>
                  <div className="text-[10px] text-gray-400">
                    {getExportModeDescription(mode)}
                  </div>
                </div>
              </button>
            )
          })}

          {/* Options */}
          <div className="pt-2 border-t border-gray-100 space-y-2">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={exportOptions.preserveFonts}
                onChange={(e) =>
                  actions.setExportOptions({
                    preserveFonts: e.target.checked,
                  })
                }
                className="w-3.5 h-3.5 rounded border-gray-300 text-red-500"
              />
              <span className="text-[10px] text-gray-600">Preserve Fonts</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={exportOptions.preserveImages}
                onChange={(e) =>
                  actions.setExportOptions({
                    preserveImages: e.target.checked,
                  })
                }
                className="w-3.5 h-3.5 rounded border-gray-300 text-red-500"
              />
              <span className="text-[10px] text-gray-600">Preserve Images</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={exportOptions.preserveMetadata}
                onChange={(e) =>
                  actions.setExportOptions({
                    preserveMetadata: e.target.checked,
                  })
                }
                className="w-3.5 h-3.5 rounded border-gray-300 text-red-500"
              />
              <span className="text-[10px] text-gray-600">Preserve Metadata</span>
            </label>
          </div>
        </div>

        <DialogFooter className="mt-6">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={handleExport}
            disabled={isExporting}
            className="gap-2"
          >
            {isExporting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Download className="w-4 h-4" />
            )}
            Export PDF
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
