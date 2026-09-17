// ============================================================
// Excel to PDF - Left Sidebar (Workbooks + Worksheets)
// ============================================================


import {
  FileSpreadsheet,
  X,
  Eye,
  CheckSquare,
  Square,
  AlertCircle,
  Loader2,
  Table2,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { useExcelToPdfStore } from "@/store/excelToPdfStore"
import { useWorkbookUpload } from "@/hooks/useWorkbookUpload"
import { useWorkbookPreview } from "@/hooks/useWorkbookPreview"
import { formatFileSize } from "@/lib/excelUtils"

export default function ExcelLeftSidebar() {
  const workbooks = useExcelToPdfStore((s) => s.workbooks)
  const selectedIds = useExcelToPdfStore((s) => s.selectedIds)
  const removeWorkbook = useExcelToPdfStore((s) => s.actions.removeWorkbook)
  const toggleSelect = useExcelToPdfStore((s) => s.actions.toggleSelect)
  const selectAll = useExcelToPdfStore((s) => s.actions.selectAll)
  const deselectAll = useExcelToPdfStore((s) => s.actions.deselectAll)
  const toggleWorksheet = useExcelToPdfStore((s) => s.actions.toggleWorksheet)
  const { openFilePicker, handleDrop, handleDragOver } = useWorkbookUpload()
  const { openPreview } = useWorkbookPreview()

  const allLoaded = workbooks.filter((wb) => wb.status === "loaded")
  const allSelected = allLoaded.length > 0 && selectedIds.length === allLoaded.length

  return (
    <div
      className="w-72 border-r border-border bg-card flex flex-col h-full overflow-hidden"
      onDrop={handleDrop}
      onDragOver={handleDragOver}
    >
      {/* Header */}
      <div className="p-3 border-b border-border">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-sm font-medium">Workbooks</h3>
          <span className="text-xs text-muted-foreground">
            {workbooks.length} file{workbooks.length !== 1 ? "s" : ""}
          </span>
        </div>
        <div className="flex gap-1">
          <Button variant="outline" size="sm" className="flex-1 h-7 text-xs" onClick={openFilePicker}>
            + Add Files
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="h-7 text-xs"
            onClick={allSelected ? deselectAll : selectAll}
            disabled={allLoaded.length === 0}
          >
            {allSelected ? "Deselect" : "Select All"}
          </Button>
        </div>
      </div>

      {/* Workbook List */}
      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        {workbooks.length === 0 && (
          <div className="text-center py-8 text-muted-foreground text-xs">
            <p>No files added yet.</p>
            <p className="mt-1">Click "Add Files" or drag & drop Excel/CSV files here.</p>
          </div>
        )}

        {workbooks.map((wb) => {
          const isSelected = selectedIds.includes(wb.id)
          const isLoading = wb.status === "loading"
          const isError = wb.status === "error"

          return (
            <div
              key={wb.id}
              className={`rounded border transition-colors ${
                isSelected
                  ? "bg-green-50 border-green-200"
                  : "hover:bg-muted border-transparent"
              }`}
            >
              {/* Workbook Row */}
              <div
                className="flex items-start gap-2 p-2 cursor-pointer"
                onClick={() => toggleSelect(wb.id)}
              >
                <div className="mt-0.5 shrink-0">
                  {isSelected ? (
                    <CheckSquare className="h-4 w-4 text-green-600" />
                  ) : (
                    <Square className="h-4 w-4 text-muted-foreground" />
                  )}
                </div>

                <div className="mt-0.5 shrink-0">
                  {isLoading ? (
                    <Loader2 className="h-5 w-5 text-blue-500 animate-spin" />
                  ) : isError ? (
                    <AlertCircle className="h-5 w-5 text-red-500" />
                  ) : (
                    <FileSpreadsheet className="h-5 w-5 text-green-600" />
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium truncate">{wb.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {formatFileSize(wb.size)}
                    {wb.sheetCount > 0 && ` · ${wb.sheetCount} sheet${wb.sheetCount !== 1 ? "s" : ""}`}
                    {isLoading && " · Loading..."}
                  </p>
                  {isError && wb.error && (
                    <p className="text-xs text-red-500 mt-0.5" title={wb.error}>
                      {wb.error.length > 50 ? wb.error.slice(0, 50) + "..." : wb.error}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                  {wb.status === "loaded" && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-6 w-6 p-0"
                      onClick={(e) => {
                        e.stopPropagation()
                        openPreview(wb.id)
                      }}
                    >
                      <Eye className="h-3.5 w-3.5" />
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-6 w-6 p-0 text-red-500 hover:text-red-600"
                    onClick={(e) => {
                      e.stopPropagation()
                      removeWorkbook(wb.id)
                    }}
                  >
                    <X className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>

              {/* Worksheet List */}
              {wb.status === "loaded" && wb.worksheets.length > 0 && (
                <div className="px-2 pb-2 space-y-0.5">
                  <div className="flex items-center gap-1 text-[10px] text-muted-foreground px-1 mb-1">
                    <Table2 className="h-3 w-3" />
                    <span>Worksheets</span>
                  </div>
                  {wb.worksheets.map((ws) => (
                    <div
                      key={ws.index}
                      className="flex items-center gap-2 px-2 py-1 rounded text-xs hover:bg-muted/50 cursor-pointer"
                      onClick={(e) => {
                        e.stopPropagation()
                        toggleWorksheet(wb.id, ws.index)
                      }}
                    >
                      {ws.selected ? (
                        <CheckSquare className="h-3 w-3 text-green-600 shrink-0" />
                      ) : (
                        <Square className="h-3 w-3 text-muted-foreground shrink-0" />
                      )}
                      <span className="truncate flex-1">{ws.name}</span>
                      <span className="text-[10px] text-muted-foreground shrink-0">
                        {ws.rowCount}×{ws.colCount}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
