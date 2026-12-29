// ============================================================
// JPG to PDF - Main Workspace Component
// ============================================================

import { useEffect } from "react"
import { useJPGToPdfStore } from "@/store/jpgToPdfStore"
import { syncSelectionToStore } from "@/lib/toolFileSeeding"
import { useImageUpload } from "@/hooks/useImageUpload"
import { usePdfGenerator } from "@/hooks/usePdfGenerator"
import { TopToolbar } from "./TopToolbar"
import { LeftSidebar } from "./LeftSidebar"
import { RightSidebar } from "./RightSidebar"
import { PreviewArea } from "./PreviewArea"
import { PdfPreviewModal } from "./PdfPreviewModal"


interface JPGToPdfWorkspaceProps {
  files: File[]
  onCancel: () => void
}

export function JPGToPdfWorkspace({ files, onCancel }: JPGToPdfWorkspaceProps) {
  const { processFiles, handlePaste, openFilePicker, fileInputRef, handleFileInput } = useImageUpload()
  const { download } = usePdfGenerator()
  const actions = useJPGToPdfStore((s) => s.actions)

  // Load the upload-screen selection exactly once; replace stale
  // images from a previous session instead of appending.
  useEffect(() => {
    const state = useJPGToPdfStore.getState()
    syncSelectionToStore(files, state.images, () => state.actions.reset(), (f) => processFiles(f))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [files])

  // Global paste handler
  useEffect(() => {
    const handler = (e: ClipboardEvent) => {
      const items = Array.from(e.clipboardData?.items || [])
      const hasImage = items.some((item) => item.type.startsWith("image/"))
      if (hasImage) {
        handlePaste(e)
      }
    }
    window.addEventListener("paste", handler)
    return () => window.removeEventListener("paste", handler)
  }, [handlePaste])

  // Global keyboard shortcuts
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const ctrl = e.ctrlKey || e.metaKey

      if (ctrl && e.key === "o") {
        e.preventDefault()
        // Trigger upload - handled by TopToolbar
      } else if (ctrl && e.key === "s") {
        e.preventDefault()
        download()
      } else if (ctrl && e.key === "a") {
        e.preventDefault()
        actions.selectAll()
      } else if (ctrl && e.key === "z") {
        e.preventDefault()
        actions.undo()
      } else if (ctrl && e.key === "y") {
        e.preventDefault()
        actions.redo()
      } else if (e.key === "Delete" || e.key === "Backspace") {
        const { selectedImageIds } = useJPGToPdfStore.getState()
        if (selectedImageIds.length > 0) {
          actions.bulkDelete()
        }
      }
    }

    window.addEventListener("keydown", handler)
    return () => window.removeEventListener("keydown", handler)
  }, [download, actions])

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      actions.clearGeneratedPdf()
    }
  }, [actions])

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-background">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={handleFileInput}
      />
      <TopToolbar onCancel={onCancel} onUpload={openFilePicker} />
      <div className="flex-1 flex overflow-hidden">
        <LeftSidebar onUpload={openFilePicker} />
        <PreviewArea />
        <RightSidebar />
      </div>
      <PdfPreviewModal />
    </div>
  )
}
