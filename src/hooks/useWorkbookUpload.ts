// ============================================================
// Excel to PDF - File Upload Hook
// ============================================================

import { useCallback, useRef } from "react"
import { useExcelToPdfStore } from "@/store/excelToPdfStore"

const ACCEPTED_EXTENSIONS = ["xls", "xlsx", "xlsm", "csv", "ods"]

export function useWorkbookUpload() {
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const addWorkbook = useExcelToPdfStore((s) => s.actions.addWorkbook)

  const openFilePicker = useCallback(() => {
    const input = document.createElement("input")
    input.type = "file"
    input.accept = ".xls,.xlsx,.xlsm,.csv,.ods"
    input.multiple = true
    input.onchange = (e) => {
      const files = (e.target as HTMLInputElement).files
      if (files) {
        Array.from(files).forEach((file) => {
          const ext = file.name.split(".").pop()?.toLowerCase()
          if (ext && ACCEPTED_EXTENSIONS.includes(ext)) {
            addWorkbook(file)
          }
        })
      }
    }
    input.click()
    fileInputRef.current = input
  }, [addWorkbook])

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault()
      e.stopPropagation()
      const files = e.dataTransfer.files
      Array.from(files).forEach((file) => {
        const ext = file.name.split(".").pop()?.toLowerCase()
        if (ext && ACCEPTED_EXTENSIONS.includes(ext)) {
          addWorkbook(file)
        }
      })
    },
    [addWorkbook]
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
