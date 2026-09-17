// ============================================================
// Excel to PDF - Preview Area (Center)
// ============================================================


import {
  ChevronLeft,
  ChevronRight,
  FileSpreadsheet,
  Table2,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { useExcelToPdfStore } from "@/store/excelToPdfStore"
import { useWorkbookPreview } from "@/hooks/useWorkbookPreview"
import { useWorkbookUpload } from "@/hooks/useWorkbookUpload"

export default function ExcelPreviewArea() {
  const workbooks = useExcelToPdfStore((s) => s.workbooks)
  const {
    showPreview,
    currentWorkbook,
    currentSheets,
    currentSheet,
    currentSheetIndex,
    goToNext,
    goToPrev,
    closePreview,
  } = useWorkbookPreview()
  const { openFilePicker, handleDrop, handleDragOver } = useWorkbookUpload()

  // Preview mode
  if (showPreview && currentWorkbook && currentSheet) {
    return (
      <div className="flex-1 flex flex-col bg-muted/30 overflow-hidden">
        {/* Preview Header */}
        <div className="flex items-center justify-between px-4 py-2 bg-card border-b border-border">
          <div className="text-xs text-muted-foreground">
            {currentWorkbook.name} — {currentSheet.name}
          </div>
          <div className="flex items-center gap-1">
            <Button
              variant="outline"
              size="sm"
              className="h-7 w-7 p-0"
              onClick={goToPrev}
              disabled={currentSheetIndex === 0}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="text-xs px-2 min-w-[80px] text-center">
              {currentSheetIndex + 1} / {currentSheets.length}
            </span>
            <Button
              variant="outline"
              size="sm"
              className="h-7 w-7 p-0"
              onClick={goToNext}
              disabled={currentSheetIndex >= currentSheets.length - 1}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
            <Button variant="ghost" size="sm" className="h-7 text-xs ml-2" onClick={closePreview}>
              Close
            </Button>
          </div>
        </div>

        {/* Sheet Preview */}
        <div className="flex-1 flex items-center justify-center p-6 overflow-auto">
          {currentSheet.preview ? (
            <img
              src={currentSheet.preview}
              alt={currentSheet.name}
              className="max-w-full max-h-full object-contain shadow-lg rounded border"
            />
          ) : (
            <div className="w-[600px] h-[400px] bg-white shadow-lg rounded border flex items-center justify-center text-muted-foreground text-sm">
              <div className="text-center">
                <Table2 className="h-12 w-12 mx-auto mb-2 opacity-30" />
                <p>{currentSheet.name}</p>
                <p className="text-xs mt-1">
                  {currentSheet.rowCount} rows × {currentSheet.colCount} cols
                </p>
                <p className="text-xs mt-1">Preview not available</p>
              </div>
            </div>
          )}
        </div>

        {/* Sheet Tabs */}
        {currentSheets.length > 1 && (
          <div className="border-t border-border bg-card px-4 py-2">
            <div className="flex gap-1 overflow-x-auto">
              {currentSheets.map((sheet, i) => (
                <button
                  key={sheet.index}
                  className={`shrink-0 px-3 py-1 rounded text-xs transition-colors ${
                    i === currentSheetIndex
                      ? "bg-green-100 text-green-800 font-medium"
                      : "hover:bg-muted text-muted-foreground"
                  }`}
                  onClick={() => useExcelToPdfStore.getState().actions.setPreviewSheet(i)}
                >
                  {sheet.name}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    )
  }

  // Default view
  return (
    <div
      className="flex-1 flex items-center justify-center bg-muted/30 overflow-hidden"
      onDrop={handleDrop}
      onDragOver={handleDragOver}
    >
      {workbooks.length === 0 ? (
        <div className="text-center p-8">
          <div className="w-24 h-24 mx-auto mb-6 rounded-full bg-green-100 flex items-center justify-center">
            <FileSpreadsheet className="h-12 w-12 text-green-600" />
          </div>
          <h3 className="text-lg font-medium mb-2">Convert Excel to PDF</h3>
          <p className="text-sm text-muted-foreground mb-4 max-w-md">
            Upload your Excel or CSV files and convert them to PDF.
            All processing happens in your browser — your files never leave your device.
          </p>
          <Button onClick={openFilePicker} className="bg-green-600 hover:bg-green-700 text-white">
            <FileSpreadsheet className="h-4 w-4 mr-2" />
            Select Excel Files
          </Button>
          <p className="text-xs text-muted-foreground mt-3">
            or drag & drop files here
          </p>
          <p className="text-xs text-muted-foreground mt-1">
            Supports XLS, XLSX, XLSM, CSV, ODS
          </p>
        </div>
      ) : (
        <div className="text-center p-4">
          <FileSpreadsheet className="h-16 w-16 mx-auto mb-4 text-green-300" />
          <p className="text-sm text-muted-foreground">
            {workbooks.length} workbook{workbooks.length !== 1 ? "s" : ""} added.
          </p>
          <p className="text-xs text-muted-foreground mt-1">
            Click the eye icon to preview sheets, or click Convert to generate PDFs.
          </p>
        </div>
      )}
    </div>
  )
}
