// ============================================================
// Remove Pages - Keyboard Shortcuts Hook
// ============================================================

import { useEffect, useCallback } from "react"
import { useRemovePagesStore } from "@/store/removePagesStore"

export function useRemoveKeyboardShortcuts() {
  const undo = useRemovePagesStore((s) => s.actions.undo)
  const redo = useRemovePagesStore((s) => s.actions.redo)
  const removeSelectedPages = useRemovePagesStore((s) => s.actions.removeSelectedPages)
  const selectAllPages = useRemovePagesStore((s) => s.actions.selectAllPages)
  const deselectAllPages = useRemovePagesStore((s) => s.actions.deselectAllPages)
  const activeDocumentId = useRemovePagesStore((s) => s.activeDocumentId)
  const startProcessing = useRemovePagesStore((s) => s.actions.startProcessing)

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      const isCtrl = e.metaKey || e.ctrlKey

      // Ctrl+Z: Undo
      if (isCtrl && e.key === "z" && !e.shiftKey) {
        e.preventDefault()
        undo()
        return
      }

      // Ctrl+Y or Ctrl+Shift+Z: Redo
      if ((isCtrl && e.key === "y") || (isCtrl && e.shiftKey && e.key === "z")) {
        e.preventDefault()
        redo()
        return
      }

      // Delete: Remove selected pages
      if (e.key === "Delete" && activeDocumentId) {
        e.preventDefault()
        removeSelectedPages(activeDocumentId)
        return
      }

      // Ctrl+A: Select all
      if (isCtrl && e.key === "a" && activeDocumentId) {
        e.preventDefault()
        selectAllPages(activeDocumentId)
        return
      }

      // Ctrl+D: Deselect all
      if (isCtrl && e.key === "d" && activeDocumentId) {
        e.preventDefault()
        deselectAllPages(activeDocumentId)
        return
      }

      // Ctrl+S: Download/Save
      if (isCtrl && e.key === "s") {
        e.preventDefault()
        startProcessing()
        return
      }
    },
    [undo, redo, removeSelectedPages, selectAllPages, deselectAllPages, activeDocumentId, startProcessing]
  )

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [handleKeyDown])
}
