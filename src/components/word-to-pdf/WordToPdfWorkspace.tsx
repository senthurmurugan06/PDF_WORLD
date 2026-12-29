// ============================================================
// Word to PDF - Main Workspace
// ============================================================

import { useEffect } from "react"
import WordToolbar from "./WordToolbar"
import WordLeftSidebar from "./WordLeftSidebar"
import WordRightSidebar from "./WordRightSidebar"
import WordPreviewArea from "./WordPreviewArea"
import WordConversionProgress from "./WordConversionProgress"
import { useWordToPdfStore } from "@/store/wordToPdfStore"
import { syncSelectionToStore } from "@/lib/toolFileSeeding"

interface WordToPdfWorkspaceProps {
  files: readonly File[]
  onCancel: () => void
}

export default function WordToPdfWorkspace({ files, onCancel }: WordToPdfWorkspaceProps) {
  const showSettings = useWordToPdfStore((s) => s.showSettings)
  const addFiles = useWordToPdfStore((s) => s.actions.addFiles)
  const startConversion = useWordToPdfStore((s) => s.actions.startConversion)

  // Load the upload-screen selection exactly once; replace any
  // stale files from a previous session instead of appending.
  useEffect(() => {
    const state = useWordToPdfStore.getState()
    syncSelectionToStore(files, state.files, state.actions.clearFiles, (f) => addFiles(f))
  }, [files, addFiles])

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
      <WordToolbar />

      {/* Main Content */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Sidebar - File List */}
        <WordLeftSidebar />

        {/* Center - Preview Area */}
        <WordPreviewArea />

        {/* Right Sidebar - Settings (conditional) */}
        {showSettings && <WordRightSidebar />}
      </div>

      {/* Bottom - Conversion Progress */}
      <WordConversionProgress />
    </div>
  )
}
