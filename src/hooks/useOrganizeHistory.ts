// ============================================================
// Organize PDF - History Hook
// ============================================================

import { useCallback } from "react"
import { useOrganizePdfStore } from "@/store/organizePdfStore"

export function useOrganizeHistory() {
  const history = useOrganizePdfStore((s) => s.history)
  const historyIndex = useOrganizePdfStore((s) => s.historyIndex)
  const undo = useOrganizePdfStore((s) => s.actions.undo)
  const redo = useOrganizePdfStore((s) => s.actions.redo)

  const isUndoable = historyIndex >= 0
  const isRedoable = historyIndex < history.length - 1
  const undoCount = historyIndex + 1
  const redoCount = history.length - historyIndex - 1

  const handleUndo = useCallback(() => {
    if (isUndoable) undo()
  }, [isUndoable, undo])

  const handleRedo = useCallback(() => {
    if (isRedoable) redo()
  }, [isRedoable, redo])

  return {
    history,
    historyIndex,
    isUndoable,
    isRedoable,
    undoCount,
    redoCount,
    undo: handleUndo,
    redo: handleRedo,
  }
}
