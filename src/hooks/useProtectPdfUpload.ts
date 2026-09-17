// ============================================================
// Protect PDF - Upload Hook
// ============================================================

import { useCallback, useState, useRef } from "react"
import { useProtectPdfStore } from "@/store/protectPdfStore"

export function useProtectPdfUpload() {
  const addFile = useProtectPdfStore((s) => s.actions.addFile)
  const removeFile = useProtectPdfStore((s) => s.actions.removeFile)
  const clearFiles = useProtectPdfStore((s) => s.actions.clearFiles)
  const files = useProtectPdfStore((s) => s.files)
  const [isDragging, setIsDragging] = useState(false)
  const dragCounter = useRef(0)

  const loadedCount = files.length
  const totalPages = files.reduce((sum, f) => sum + f.pageCount, 0)

  const addFiles = useCallback(
    async (fileList: FileList | readonly File[]) => {
      for (let i = 0; i < fileList.length; i++) {
        const file = fileList[i]
        if (
          file.type === "application/pdf" ||
          file.name.toLowerCase().endsWith(".pdf")
        ) {
          await addFile(file)
        }
      }
    },
    [addFile]
  )

  const handleDragEnter = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    dragCounter.current++
    if (e.dataTransfer.types.includes("Files")) {
      setIsDragging(true)
    }
  }, [])

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    dragCounter.current--
    if (dragCounter.current === 0) {
      setIsDragging(false)
    }
  }, [])

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
  }, [])

  const handleDrop = useCallback(
    async (e: React.DragEvent) => {
      e.preventDefault()
      e.stopPropagation()
      setIsDragging(false)
      dragCounter.current = 0

      if (e.dataTransfer.files.length > 0) {
        await addFiles(e.dataTransfer.files)
      }
    },
    [addFiles]
  )

  const handleFileInputChange = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      if (e.target.files && e.target.files.length > 0) {
        await addFiles(e.target.files)
        e.target.value = ""
      }
    },
    [addFiles]
  )

  return {
    files,
    loadedCount,
    totalPages,
    isDragging,
    addFiles,
    removeFile,
    clearFiles,
    handleDragEnter,
    handleDragLeave,
    handleDragOver,
    handleDrop,
    handleFileInputChange,
  }
}
