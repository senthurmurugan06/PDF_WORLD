// ============================================================
// PDF to Image - Upload Hook
// ============================================================

import { useCallback } from "react"
import { usePdfToImageStore } from "@/store/pdfToImageStore"

export function usePdfUpload() {
  const addFile = usePdfToImageStore((s) => s.actions.addFile)

  const openFilePicker = useCallback(() => {
    const input = document.createElement("input")
    input.type = "file"
    input.accept = ".pdf,application/pdf"
    input.multiple = true
    input.onchange = (e) => {
      const target = e.target as HTMLInputElement
      if (target.files) {
        Array.from(target.files).forEach((file) => addFile(file))
      }
    }
    input.click()
  }, [addFile])

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault()
      e.stopPropagation()
      const droppedFiles = Array.from(e.dataTransfer.files).filter(
        (f) => f.type === "application/pdf" || f.name.endsWith(".pdf")
      )
      droppedFiles.forEach((file) => addFile(file))
    },
    [addFile]
  )

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
  }, [])

  return {
    openFilePicker,
    handleDrop,
    handleDragOver,
  }
}
