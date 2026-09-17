// ============================================================
// Organize PDF - Keyboard Shortcuts Hook
// ============================================================

import { useEffect, useCallback } from "react"
import { useOrganizePdfStore } from "@/store/organizePdfStore"

export function useOrganizeKeyboardShortcuts() {
  const undo = useOrganizePdfStore((s) => s.actions.undo)
  const redo = useOrganizePdfStore((s) => s.actions.redo)
  const selectAllPages = useOrganizePdfStore((s) => s.actions.selectAllPages)
  const deselectAllPages = useOrganizePdfStore((s) => s.actions.deselectAllPages)
  const deleteSelectedPages = useOrganizePdfStore((s) => s.actions.deleteSelectedPages)
  const duplicateSelectedPages = useOrganizePdfStore((s) => s.actions.duplicateSelectedPages)
  const rotateSelectedPages = useOrganizePdfStore((s) => s.actions.rotateSelectedPages)
  const startProcessing = useOrganizePdfStore((s) => s.actions.startProcessing)
  const activeDocumentId = useOrganizePdfStore((s) => s.activeDocumentId)
  const isProcessing = useOrganizePdfStore((s) => s.isProcessing)
  const closeContextMenu = useOrganizePdfStore((s) => s.actions.closeContextMenu)

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      // Ignore if typing in an input
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return
      }

      const isCtrl = e.metaKey || e.ctrlKey

      // Ctrl+Z - Undo
      if (isCtrl && e.key === "z" && !e.shiftKey) {
        e.preventDefault()
        undo()
        return
      }

      // Ctrl+Y or Ctrl+Shift+Z - Redo
      if (isCtrl && (e.key === "y" || (e.key === "z" && e.shiftKey))) {
        e.preventDefault()
        redo()
        return
      }

      // Ctrl+A - Select All
      if (isCtrl && e.key === "a" && activeDocumentId) {
        e.preventDefault()
        selectAllPages(activeDocumentId)
        return
      }

      // Ctrl+D - Duplicate
      if (isCtrl && e.key === "d" && activeDocumentId) {
        e.preventDefault()
        duplicateSelectedPages(activeDocumentId)
        return
      }

      // Ctrl+R - Rotate
      if (isCtrl && e.key === "r" && activeDocumentId) {
        e.preventDefault()
        rotateSelectedPages(activeDocumentId, 90)
        return
      }

      // Ctrl+S - Save/Download
      if (isCtrl && e.key === "s") {
        e.preventDefault()
        if (!isProcessing) startProcessing()
        return
      }

      // Delete/Backspace - Delete selected pages
      if ((e.key === "Delete" || e.key === "Backspace") && activeDocumentId) {
        e.preventDefault()
        deleteSelectedPages(activeDocumentId)
        return
      }

      // Escape - Close context menu, deselect
      if (e.key === "Escape") {
        closeContextMenu()
        if (activeDocumentId) deselectAllPages(activeDocumentId)
        return
      }
    },
    [undo, redo, selectAllPages, deselectAllPages, deleteSelectedPages, duplicateSelectedPages, rotateSelectedPages, startProcessing, activeDocumentId, isProcessing, closeContextMenu]
  )

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [handleKeyDown])
}
