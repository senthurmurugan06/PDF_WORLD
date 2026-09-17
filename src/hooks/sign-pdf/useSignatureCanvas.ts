import { useRef, useState, useCallback } from "react"
import type { SignatureStroke } from "@/types/signPdf"

export function useSignatureCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const [strokes, setStrokes] = useState<readonly SignatureStroke[]>([])
  const [isDrawing, setIsDrawing] = useState(false)
  const [undoStack, setUndoStack] = useState<readonly SignatureStroke[][]>([])

  const commit = useCallback(() => {
    if (!canvasRef.current) return null
    const canvas = canvasRef.current
    return canvas.toDataURL("image/png")
  }, [])

  const clear = useCallback(() => {
    setUndoStack((prev) => [...prev, [...strokes]])
    setStrokes([])
    const canvas = canvasRef.current
    if (canvas) {
      const ctx = canvas.getContext("2d")
      if (ctx) {
        ctx.clearRect(0, 0, canvas.width, canvas.height)
      }
    }
  }, [strokes])

  const undo = useCallback(() => {
    if (undoStack.length === 0) return
    const prev = undoStack[undoStack.length - 1]
    setUndoStack((s) => s.slice(0, -1))
    setStrokes(prev)
  }, [undoStack])

  return {
    canvasRef,
    strokes,
    setStrokes,
    isDrawing,
    setIsDrawing,
    commit,
    clear,
    undo,
    canUndo: undoStack.length > 0,
  }
}
