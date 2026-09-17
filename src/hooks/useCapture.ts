// ============================================================
// Scan to PDF - Capture Hook
// ============================================================

import { useCallback, useRef, useState } from "react"
import { useScanPdfStore } from "@/store/scanPdfStore"
import {
  ClientDocumentCaptureEngine,
  type CapturedImage,
} from "@/lib/documentCaptureEngine"
import { validateScanImageFiles } from "@/utils/imageUtils"

const captureEngine = new ClientDocumentCaptureEngine()

export function useCapture() {
  const addPage = useScanPdfStore((s) => s.actions.addPage)
  const pages = useScanPdfStore((s) => s.pages)
  const [isUploading, setIsUploading] = useState(false)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  // Capture frame from camera
  const captureFromCamera = useCallback(
    (dataUrl: string) => {
      if (!dataUrl) return

      const img = new Image()
      img.onload = () => {
        const image: CapturedImage = {
          id: `cam-${Date.now()}-${Math.random().toString(36).slice(2)}`,
          originalDataUrl: dataUrl,
          thumbnail: dataUrl, // Will be optimized
          width: img.naturalWidth,
          height: img.naturalHeight,
          fileName: `capture-${Date.now()}.jpg`,
          fileSize: Math.round((dataUrl.length * 3) / 4),
          capturedAt: Date.now(),
        }
        addPage(image, "camera")
      }
      img.src = dataUrl
    },
    [addPage]
  )

  // Upload images from files
  const uploadImages = useCallback(
    async (fileList: FileList | readonly File[]) => {
      setIsUploading(true)
      setUploadError(null)

      try {
        const files = Array.from(fileList)
        const { valid, rejected } = validateScanImageFiles(files)

        if (rejected.length > 0) {
          const reasons = rejected.map((r) => r.reason).join(", ")
          setUploadError(`Skipped ${rejected.length} file(s): ${reasons}`)
        }

        if (valid.length === 0) {
          setUploadError("No valid image files found")
          return
        }

        const images = await captureEngine.uploadImages(valid)
        for (const image of images) {
          addPage(image, "upload")
        }
      } catch (err) {
        setUploadError(
          err instanceof Error ? err.message : "Failed to upload images"
        )
      } finally {
        setIsUploading(false)
      }
    },
    [addPage]
  )

  // Trigger file input click
  const triggerFileInput = useCallback(() => {
    fileInputRef.current?.click()
  }, [])

  // Handle file input change
  const handleFileInputChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      if (e.target.files && e.target.files.length > 0) {
        uploadImages(e.target.files)
        e.target.value = ""
      }
    },
    [uploadImages]
  )

  // Handle paste events
  const handlePaste = useCallback(
    (e: React.ClipboardEvent | ClipboardEvent) => {
      const items = e instanceof ClipboardEvent ? e.clipboardData?.items : e.clipboardData.items
      if (!items) return

      const files: File[] = []
      for (let i = 0; i < items.length; i++) {
        if (items[i].type.startsWith("image/")) {
          const file = items[i].getAsFile()
          if (file) files.push(file)
        }
      }

      if (files.length > 0) {
        uploadImages(files)
      }
    },
    [uploadImages]
  )

  // Handle drag and drop
  const [isDragging, setIsDragging] = useState(false)
  const dragCounterRef = useRef(0)

  const handleDragEnter = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    dragCounterRef.current++
    if (e.dataTransfer.types.includes("Files")) {
      setIsDragging(true)
    }
  }, [])

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    dragCounterRef.current--
    if (dragCounterRef.current === 0) {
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
      dragCounterRef.current = 0

      if (e.dataTransfer.files.length > 0) {
        uploadImages(e.dataTransfer.files)
      }
    },
    [uploadImages]
  )

  return {
    pages,
    isUploading,
    isDragging,
    uploadError,
    captureFromCamera,
    uploadImages,
    triggerFileInput,
    handleFileInputChange,
    handlePaste,
    handleDragEnter,
    handleDragLeave,
    handleDragOver,
    handleDrop,
    fileInputRef,
  }
}
