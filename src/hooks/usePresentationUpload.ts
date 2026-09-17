// ============================================================
// PPT to PDF - File Upload Hook
// ============================================================

import { useCallback, useRef } from "react"
import { usePptToPdfStore } from "@/store/pptToPdfStore"

const ACCEPTED_TYPES = [
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  ".ppt",
  ".pptx",
]

export function usePresentationUpload() {
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const addPresentation = usePptToPdfStore((s) => s.actions.addPresentation)

  const openFilePicker = useCallback(() => {
    const input = document.createElement("input")
    input.type = "file"
    input.accept = ".ppt,.pptx"
    input.multiple = true
    input.onchange = (e) => {
      const files = (e.target as HTMLInputElement).files
      if (files) {
        Array.from(files).forEach((file) => {
          const ext = file.name.split(".").pop()?.toLowerCase()
          if (ext === "ppt" || ext === "pptx") {
            addPresentation(file)
          }
        })
      }
    }
    input.click()
    fileInputRef.current = input
  }, [addPresentation])

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault()
      e.stopPropagation()
      const files = e.dataTransfer.files
      Array.from(files).forEach((file) => {
        const ext = file.name.split(".").pop()?.toLowerCase()
        if (ext === "ppt" || ext === "pptx") {
          addPresentation(file)
        }
      })
    },
    [addPresentation]
  )

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
  }, [])

  return {
    openFilePicker,
    handleDrop,
    handleDragOver,
    acceptedTypes: ACCEPTED_TYPES.join(","),
  }
}
