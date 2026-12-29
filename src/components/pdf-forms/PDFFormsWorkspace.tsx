// ============================================================
// PDF Forms Workspace - Main Layout
// ============================================================

import { useCallback, useEffect, useState } from "react"
import { usePDFFormsStore } from "@/store/pdfFormsStore"
import { usePdfForms, useKeyboardShortcuts } from "@/hooks/usePdfForms"
import { PDFFormsToolbar } from "./Toolbar/PDFFormsToolbar"
import { PDFFormsLeftSidebar } from "./Sidebar/PDFFormsLeftSidebar"
import { PDFFormsRightSidebar } from "./Sidebar/PDFFormsRightSidebar"
import { PDFFormsCanvas } from "./Canvas/PDFFormsCanvas"
import { PDFFormsFieldToolbar } from "./Toolbar/PDFFormsFieldToolbar"
import { PDFFormsPreview } from "./Preview/PDFFormsPreview"

interface PDFFormsWorkspaceProps {
  files: File[]
  onCancel: () => void
}

export function PDFFormsWorkspace({ files, onCancel }: PDFFormsWorkspaceProps) {
  const file = files[0]
  const {
    file: storeFile,
    isLoading,
    editorMode,
    sidebarOpen,
    propertiesPanelOpen,
    error,
    actions,
  } = usePDFFormsStore()

  const { loadPDF, exportPDF } = usePdfForms()
  const [showPreview, setShowPreview] = useState(false)

  useEffect(() => {
    // Load the newly selected document even if a previous one is
    // still in the store (cancel/revisit with a different file).
    if (file && (!storeFile || storeFile.name !== file.name || storeFile.size !== file.size)) {
      loadPDF(file)
    }
  }, [file, storeFile, loadPDF])

  useKeyboardShortcuts()

  const handleExport = useCallback(
    async (mode: "interactive" | "flattened" | "readonly") => {
      await exportPDF(mode)
    },
    [exportPDF]
  )

  const handleTogglePreview = useCallback(() => {
    setShowPreview((prev) => !prev)
    actions.setViewMode(showPreview ? "edit" : "preview")
  }, [showPreview, actions])

  if (error) {
    return (
      <div className="fixed inset-0 z-50 bg-white flex items-center justify-center">
        <div className="text-center space-y-4">
          <p className="text-red-500 text-sm">{error}</p>
          <button
            onClick={onCancel}
            className="px-4 py-2 bg-gray-100 rounded-lg text-sm font-medium hover:bg-gray-200"
          >
            Go Back
          </button>
        </div>
      </div>
    )
  }

  if (isLoading) {
    return (
      <div className="fixed inset-0 z-50 bg-white flex items-center justify-center">
        <div className="text-center space-y-3">
          <div className="w-8 h-8 border-2 border-red-500 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-sm text-gray-500">Loading PDF...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="fixed inset-0 z-50 bg-white flex flex-col overflow-hidden">
      <PDFFormsToolbar
        onCancel={onCancel}
        onExport={handleExport}
        onTogglePreview={handleTogglePreview}
      />

      <div className="flex-1 flex overflow-hidden">
        {sidebarOpen && <PDFFormsLeftSidebar />}

        <main className="flex-1 flex flex-col bg-gray-100 relative min-w-0 overflow-hidden">
          {showPreview ? (
            <PDFFormsPreview />
          ) : (
            <PDFFormsCanvas />
          )}

          {editorMode === "create" && <PDFFormsFieldToolbar />}
        </main>

        {propertiesPanelOpen && <PDFFormsRightSidebar />}
      </div>
    </div>
  )
}
