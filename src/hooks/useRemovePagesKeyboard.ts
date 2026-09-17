// ============================================================
// Remove Pages - Keyboard Shortcuts Hook
// ============================================================

import { useEffect } from "react"
import { useRemovePagesStore } from "@/store/removePagesStore"

export function useRemovePagesKeyboard() {
  const actions = useRemovePagesStore((s) => s.actions)
  const activeDocumentId = useRemovePagesStore((s) => s.activeDocumentId)

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't handle shortcuts when typing in inputs
      const target = e.target as HTMLElement
      if (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable) {
        return
      }

      const ctrlKey = e.ctrlKey || e.metaKey

      // Ctrl+A - Select All
      if (ctrlKey && e.key === "a") {
        e.preventDefault()
        if (activeDocumentId) actions.selectAllPages(activeDocumentId)
        return
      }

      // Ctrl+Z - Undo
      if (ctrlKey && e.key === "z" && !e.shiftKey) {
        e.preventDefault()
        actions.undo()
        return
      }

      // Ctrl+Y or Ctrl+Shift+Z - Redo
      if ((ctrlKey && e.key === "y") || (ctrlKey && e.shiftKey && e.key === "z")) {
        e.preventDefault()
        actions.redo()
        return
      }

      // Delete - Remove selected pages
      if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault()
        if (activeDocumentId) actions.removeSelectedPages(activeDocumentId)
        return
      }

      // Ctrl+S - Download/Export
      if (ctrlKey && e.key === "s") {
        e.preventDefault()
        actions.startProcessing()
        return
      }

      // Ctrl+R - Restore all pages
      if (ctrlKey && e.key === "r") {
        e.preventDefault()
        if (activeDocumentId) actions.restoreAllPages(activeDocumentId)
        return
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [actions, activeDocumentId])
}
