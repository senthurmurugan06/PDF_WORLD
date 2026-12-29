// ============================================================
// PPT to PDF - Main Workspace
// ============================================================

import { useEffect } from "react"
import PptToolbar from "./PptToolbar"
import PptLeftSidebar from "./PptLeftSidebar"
import PptRightSidebar from "./PptRightSidebar"
import PptPreviewArea from "./PptPreviewArea"
import PptConversionProgress from "./PptConversionProgress"
import { usePptToPdfStore } from "@/store/pptToPdfStore"
import { syncSelectionToStore } from "@/lib/toolFileSeeding"

interface PptToPdfWorkspaceProps {
  files: readonly File[]
  onCancel: () => void
}

export default function PptToPdfWorkspace({ files, onCancel }: PptToPdfWorkspaceProps) {
  const showSettings = usePptToPdfStore((s) => s.showSettings)
  const addPresentation = usePptToPdfStore((s) => s.actions.addPresentation)
  const startConversion = usePptToPdfStore((s) => s.actions.startConversion)

  // Process initial files from ToolTemplate
  useEffect(() => {
    const state = usePptToPdfStore.getState()
    syncSelectionToStore(files, state.presentations, state.actions.clearPresentations, (f) =>
      f.forEach((file) => addPresentation(file)),
    )
  }, [files, addPresentation])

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
      <PptToolbar />

      {/* Main Content */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Sidebar - File List */}
        <PptLeftSidebar />

        {/* Center - Preview Area */}
        <PptPreviewArea />

        {/* Right Sidebar - Settings (conditional) */}
        {showSettings && <PptRightSidebar />}
      </div>

      {/* Bottom - Conversion Progress */}
      <PptConversionProgress />
    </div>
  )
}
