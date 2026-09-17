import { useCallback, useRef, useEffect } from "react"
import * as fabric from "fabric"
import type { EditTool } from "./types"

export function useUndoRedo(
  _fabricRef: React.RefObject<fabric.Canvas | null>,
  pageSize: { width: number; height: number },
  zoom: number,
  onSave: (json: any) => void,
  onThumbnail: () => void
) {
  const historyStack = useRef<any[]>([])
  const redoStack = useRef<any[]>([])
  const isUndoRedo = useRef(false)

  const pushHistory = useCallback(
    (canvas: fabric.Canvas) => {
      if (isUndoRedo.current) return
      const json = (canvas as any).toJSON([
        "id",
        "isSearchResult",
        "pdfTextEdit",
        "pdfOriginalBounds",
        "pdfFontInfo",
        "pdfImageEdit",
        "pdfImageBounds",
        "selectable",
        "evented",
        "isStamp",
        "stampType",
        "isAnnotation",
        "annotationType",
        "isLink",
        "linkUrl",
      ])
      if (json.objects) {
        json.objects = json.objects.filter(
          (o: any) => o.id !== "pdf-background" && !o.isSearchResult
        )
      }
      if (historyStack.current.length >= 50) historyStack.current.shift()
      historyStack.current.push(json)
      redoStack.current = []
    },
    []
  )

  const undo = useCallback(
    (canvas: fabric.Canvas) => {
      if (historyStack.current.length <= 1) return
      const current = historyStack.current.pop()
      redoStack.current.push(current)
      const prev = historyStack.current[historyStack.current.length - 1]
      isUndoRedo.current = true
      canvas.loadFromJSON(prev).then(() => {
        canvas.setDimensions({ width: pageSize.width, height: pageSize.height })
        canvas.viewportTransform = [zoom, 0, 0, zoom, 0, 0]
        const objects = canvas.getObjects()
        prev.objects?.forEach((o: any, i: number) => {
          if (o.id && i < objects.length) (objects[i] as any).id = o.id
        })
        canvas.requestRenderAll()
        isUndoRedo.current = false
        onSave(prev)
        onThumbnail()
      })
    },
    [pageSize, zoom, onSave, onThumbnail]
  )

  const redo = useCallback(
    (canvas: fabric.Canvas) => {
      const next = redoStack.current.pop()
      if (!next) return
      isUndoRedo.current = true
      canvas.loadFromJSON(next).then(() => {
        canvas.setDimensions({ width: pageSize.width, height: pageSize.height })
        canvas.viewportTransform = [zoom, 0, 0, zoom, 0, 0]
        const objects = canvas.getObjects()
        next.objects?.forEach((o: any, i: number) => {
          if (o.id && i < objects.length) (objects[i] as any).id = o.id
        })
        historyStack.current.push(next)
        canvas.requestRenderAll()
        isUndoRedo.current = false
        onSave(next)
        onThumbnail()
      })
    },
    [pageSize, zoom, onSave, onThumbnail]
  )

  const clearHistory = useCallback(() => {
    historyStack.current = []
    redoStack.current = []
  }, [])

  const canUndo = historyStack.current.length > 1
  const canRedo = redoStack.current.length > 0

  return { pushHistory, undo, redo, clearHistory, canUndo, canRedo, historyStack, redoStack, isUndoRedo }
}

export function useClipboard(
  fabricRef: React.RefObject<fabric.Canvas | null>,
  onModified: () => void
) {
  const clipboard = useRef<any>(null)

  const copy = useCallback(() => {
    const canvas = fabricRef.current
    if (!canvas) return
    const active = canvas.getActiveObject()
    if (!active) return
    active.clone().then((cloned) => {
      clipboard.current = cloned
    })
  }, [fabricRef])

  const paste = useCallback(() => {
    const canvas = fabricRef.current
    if (!canvas || !clipboard.current) return
    clipboard.current.clone().then((cloned: any) => {
      canvas.discardActiveObject()
      cloned.set({
        left: cloned.left! + 20,
        top: cloned.top! + 20,
        evented: true,
      })
      ;(cloned as any).id = `${Date.now()}`
      if (cloned.type === "activeSelection") {
        cloned.canvas = canvas
        cloned.forEachObject((obj: any) => {
          canvas.add(obj)
        })
        canvas.setActiveObject(cloned)
      } else {
        canvas.add(cloned)
        canvas.setActiveObject(cloned)
      }
      clipboard.current.left! += 20
      clipboard.current.top! += 20
      canvas.requestRenderAll()
      onModified()
    })
  }, [fabricRef, onModified])

  const cut = useCallback(() => {
    copy()
    const canvas = fabricRef.current
    if (!canvas) return
    const active = canvas.getActiveObject()
    if (active) {
      canvas.remove(active)
      canvas.requestRenderAll()
      onModified()
    }
  }, [copy, fabricRef, onModified])

  return { copy, paste, cut }
}

export function useKeyboardShortcuts(
  fabricRef: React.RefObject<fabric.Canvas | null>,
  handlers: {
    undo: () => void
    redo: () => void
    copy: () => void
    paste: () => void
    cut: () => void
    delete: () => void
    selectAll: () => void
    save: () => void
    setTool: (tool: EditTool) => void
  }
) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const el = document.activeElement as HTMLElement | null
      const isInput =
        el &&
        (el.tagName === "INPUT" ||
          el.tagName === "TEXTAREA" ||
          el.isContentEditable)

      const canvas = fabricRef.current
      if (!canvas) return
      const activeObj = canvas.getActiveObject()
      const isEditing = activeObj && (activeObj as any).isEditing
      if (isEditing) return

      const mod = e.metaKey || e.ctrlKey

      if (mod && e.key.toLowerCase() === "z" && !e.shiftKey) {
        e.preventDefault()
        handlers.undo()
      } else if (mod && e.key.toLowerCase() === "z" && e.shiftKey) {
        e.preventDefault()
        handlers.redo()
      } else if (mod && e.key.toLowerCase() === "y") {
        e.preventDefault()
        handlers.redo()
      } else if (mod && e.key.toLowerCase() === "c" && !isInput) {
        e.preventDefault()
        handlers.copy()
      } else if (mod && e.key.toLowerCase() === "v" && !isInput) {
        e.preventDefault()
        handlers.paste()
      } else if (mod && e.key.toLowerCase() === "x" && !isInput) {
        e.preventDefault()
        handlers.cut()
      } else if (mod && e.key.toLowerCase() === "a" && !isInput) {
        e.preventDefault()
        handlers.selectAll()
      } else if (mod && e.key.toLowerCase() === "s") {
        e.preventDefault()
        handlers.save()
      } else if ((e.key === "Backspace" || e.key === "Delete") && !isInput) {
        if (activeObj && (activeObj as any).id !== "pdf-background") {
          if (activeObj.type === "i-text" && (activeObj as any).isEditing) return
          handlers.delete()
          e.preventDefault()
        }
      } else if (e.key === "Escape") {
        canvas.discardActiveObject()
        canvas.requestRenderAll()
        handlers.setTool("select")
      } else if (!mod && !isInput) {
        if (e.key === "v") handlers.setTool("select")
        else if (e.key === "h") handlers.setTool("hand")
        else if (e.key === "t") handlers.setTool("text")
        else if (e.key === "r") handlers.setTool("rect")
        else if (e.key === "c" && !e.metaKey && !e.ctrlKey) handlers.setTool("circle")
        else if (e.key === "l") handlers.setTool("line")
        else if (e.key === "a" && !e.metaKey && !e.ctrlKey) handlers.setTool("arrow")
        else if (e.key === "p") handlers.setTool("draw")
        else if (e.key === "e") handlers.setTool("eraser")
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [fabricRef, handlers])
}
