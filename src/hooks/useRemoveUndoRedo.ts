// ============================================================
// Remove Pages - Undo/Redo Hook
// ============================================================

import { useCallback } from "react"
import { useRemovePagesStore } from "@/store/removePagesStore"

export function useRemoveUndoRedo() {
  const history = useRemovePagesStore((s) => s.history)
  const historyIndex = useRemovePagesStore((s) => s.historyIndex)
  const undo = useRemovePagesStore((s) => s.actions.undo)
  const redo = useRemovePagesStore((s) => s.actions.redo)
  const canUndo = useRemovePagesStore((s) => s.actions.canUndo)
  const canRedo = useRemovePagesStore((s) => s.actions.canRedo)

  const undoCount = historyIndex + 1
  const redoCount = history.length - historyIndex - 1
  const isUndoable = canUndo()
  const isRedoable = canRedo()

  const handleUndo = useCallback(() => {
    if (isUndoable) undo()
  }, [isUndoable, undo])

  const handleRedo = useCallback(() => {
    if (isRedoable) redo()
  }, [isRedoable, redo])

  return {
    undoCount,
    redoCount,
    isUndoable,
    isRedoable,
    undo: handleUndo,
    redo: handleRedo,
    lastAction: historyIndex >= 0 ? history[historyIndex] : null,
  }
}
