// ============================================================
// Excel to PDF - Main Workspace
// ============================================================

import { useEffect } from "react"
import ExcelToolbar from "./ExcelToolbar"
import ExcelLeftSidebar from "./ExcelLeftSidebar"
import ExcelRightSidebar from "./ExcelRightSidebar"
import ExcelPreviewArea from "./ExcelPreviewArea"
import ExcelConversionProgress from "./ExcelConversionProgress"
import { useExcelToPdfStore } from "@/store/excelToPdfStore"
import { syncSelectionToStore } from "@/lib/toolFileSeeding"

interface ExcelToPdfWorkspaceProps {
  files: readonly File[]
  onCancel: () => void
}

export default function ExcelToPdfWorkspace({ files, onCancel }: ExcelToPdfWorkspaceProps) {
  const showSettings = useExcelToPdfStore((s) => s.showSettings)
  const addWorkbook = useExcelToPdfStore((s) => s.actions.addWorkbook)
  const startConversion = useExcelToPdfStore((s) => s.actions.startConversion)

  // Process initial files from ToolTemplate
  useEffect(() => {
    const state = useExcelToPdfStore.getState()
    syncSelectionToStore(files, state.workbooks, state.actions.clearWorkbooks, (f) =>
      f.forEach((file) => addWorkbook(file)),
    )
  }, [files, addWorkbook])

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey) {
        if (e.key === "Enter") {
          e.preventDefault()
          startConversion()
        }
      }
      if (e.key === "Escape") {
        onCancel()
      }
    }
    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [onCancel, startConversion])

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-background">
      {/* Top Toolbar */}
      <ExcelToolbar />

      {/* Main Content */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Sidebar */}
        <ExcelLeftSidebar />

        {/* Center - Preview */}
        <ExcelPreviewArea />

        {/* Right Sidebar - Settings */}
        {showSettings && <ExcelRightSidebar />}
      </div>

      {/* Bottom - Conversion Progress */}
      <ExcelConversionProgress />
    </div>
  )
}
