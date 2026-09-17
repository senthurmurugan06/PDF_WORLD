// ============================================================
// Remove Pages - Upload Hook
// ============================================================

import { useCallback, useState, useRef } from "react"
import { useRemovePagesStore } from "@/store/removePagesStore"

export function useRemovePagesUpload() {
  const addDocument = useRemovePagesStore((s) => s.actions.addDocument)
  const removeDocument = useRemovePagesStore((s) => s.actions.removeDocument)
  const documents = useRemovePagesStore((s) => s.documents)
  const [isDragging, setIsDragging] = useState(false)
  const dragCounter = useRef(0)

  const handleAddFile = useCallback(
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
        handleAddFile(e.dataTransfer.files)
      }
    },
    [handleAddFile]
  )

  const handleFileInputChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      if (e.target.files && e.target.files.length > 0) {
        handleAddFile(e.target.files)
        e.target.value = ""
      }
    },
    [handleAddFile]
  )

  const hasDocument = documents.length > 0
  const isLoaded = documents[0]?.status === "loaded"

  return {
    document: documents[0] ?? null,
    hasDocument,
    isLoaded,
    isDragging,
    handleAddFile,
    removeDocument,
    handleDragEnter,
    handleDragLeave,
    handleDragOver,
    handleDrop,
    handleFileInputChange,
  }
}
