// ============================================================
// Extract Pages - Upload Hook
// ============================================================

import { useCallback, useState, useRef } from "react"
import { useExtractPagesStore } from "@/store/extractPagesStore"

export function useExtractPdfUpload() {
  const addDocument = useExtractPagesStore((s) => s.actions.addDocument)
  const removeDocument = useExtractPagesStore((s) => s.actions.removeDocument)
  const clearDocuments = useExtractPagesStore((s) => s.actions.clearDocuments)
  const documents = useExtractPagesStore((s) => s.documents)
  const [isDragging, setIsDragging] = useState(false)
  const dragCounter = useRef(0)

  const addFiles = useCallback(
    async (fileList: FileList | readonly File[]) => {
      for (let i = 0; i < fileList.length; i++) {
        const file = fileList[i]
        if (file.type === "application/pdf" || file.name.endsWith(".pdf")) {
          await addDocument(file)
        }
      }
    },
    [addDocument]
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
    (e: React.DragEvent) => {
      e.preventDefault()
      e.stopPropagation()
      setIsDragging(false)
      dragCounter.current = 0
      if (e.dataTransfer.files.length > 0) {
        addFiles(e.dataTransfer.files)
      }
    },
    [addFiles]
  )

  const handleFileInputChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      if (e.target.files && e.target.files.length > 0) {
        addFiles(e.target.files)
        e.target.value = ""
      }
    },
    [addFiles]
  )

  const loadedCount = documents.filter((d) => d.status === "loaded").length
  const totalPages = documents
    .filter((d) => d.status === "loaded")
    .reduce((sum, d) => sum + d.pageCount, 0)

  return {
    documents,
    loadedCount,
    totalPages,
    isDragging,
    addFiles,
    removeDocument,
    clearDocuments,
    handleDragEnter,
    handleDragLeave,
    handleDragOver,
    handleDrop,
    handleFileInputChange,
  }
}
