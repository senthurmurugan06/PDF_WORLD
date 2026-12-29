// ============================================================
// JPG to PDF - Image Upload Hook
// ============================================================

import { useCallback, useRef } from "react"
import { useJPGToPdfStore } from "@/store/jpgToPdfStore"
import { validateImageFiles, createImageItem } from "@/lib/imageProcessor"
import type { ImageItem, UploadProgress } from "@/types/jpgToPdf"

// Batches currently being processed, keyed by file identity in
// order. processFiles is async (decode each image, then append),
// so a second call with the same selection while the first is
// still in flight — React StrictMode's double effect re-running
// the workspace seeding effect before any image reaches the
// store — would append every image twice. The store cannot
// dedupe this: at second-call time it is still empty. Guarding
// the in-flight batch makes seeding idempotent; adding the same
// file again after processing completes still works.
const inFlightBatches = new Set<string>()

export function useImageUpload() {
  const { actions } = useJPGToPdfStore()
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const abortRef = useRef<boolean>(false)

  const processFilesInner = useCallback(
    async (files: File[]) => {
      abortRef.current = false
      const { valid, rejected } = validateImageFiles(files)

      if (rejected.length > 0) {
        const names = rejected.map((r) => r.file.name).join(", ")
        actions.setError(`Rejected: ${names} (${rejected[0].reason})`)
      }

      if (valid.length === 0) return

      actions.setLoading(true)
      actions.setError(null)

      const progressItems: UploadProgress[] = valid.map((f) => ({
        fileName: f.name,
        progress: 0,
        status: "loading" as const,
      }))
      actions.setUploadProgress(progressItems)

      const newImages: ImageItem[] = []

      for (let i = 0; i < valid.length; i++) {
        if (abortRef.current) break

        const file = valid[i]
        actions.setUploadProgress(
          progressItems.map((p, idx) =>
            idx === i ? { ...p, status: "loading", progress: 0 } : p
          )
        )

        try {
          const item = await createImageItem(file)
          newImages.push(item)

          progressItems[i] = { ...progressItems[i], progress: 50, status: "processing" }
          actions.setUploadProgress([...progressItems])

          // Small delay to allow UI update
          await new Promise((r) => setTimeout(r, 10))

          progressItems[i] = { ...progressItems[i], progress: 100, status: "complete" }
          actions.setUploadProgress([...progressItems])
        } catch (err) {
          progressItems[i] = {
            ...progressItems[i],
            status: "error",
            error: err instanceof Error ? err.message : "Failed to process",
          }
          actions.setUploadProgress([...progressItems])
        }
      }

      if (newImages.length > 0) {
        actions.addImages(newImages)
      }

      actions.setLoading(false)
      // Clear progress after a delay
      setTimeout(() => actions.setUploadProgress([]), 2000)
    },
    [actions]
  )

  const processFiles = useCallback(
    async (files: File[]) => {
      const batchKey = files.map((f) => `${f.name}::${f.size}`).join("|")
      if (inFlightBatches.has(batchKey)) return
      inFlightBatches.add(batchKey)
      try {
        await processFilesInner(files)
      } finally {
        inFlightBatches.delete(batchKey)
      }
    },
    [processFilesInner]
  )


  const handleFileInput = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const files = Array.from(e.target.files || [])
      if (files.length > 0) processFiles(files)
      // Reset input so same file can be selected again
      if (fileInputRef.current) fileInputRef.current.value = ""
    },
    [processFiles]
  )

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault()
      e.stopPropagation()

      const files = Array.from(e.dataTransfer.files)
      if (files.length > 0) processFiles(files)
    },
    [processFiles]
  )

  const handlePaste = useCallback(
    (e: ClipboardEvent) => {
      const items = Array.from(e.clipboardData?.items || [])
      const imageFiles: File[] = []

      for (const item of items) {
        if (item.type.startsWith("image/")) {
          const file = item.getAsFile()
          if (file) imageFiles.push(file)
        }
      }

      if (imageFiles.length > 0) processFiles(imageFiles)
    },
    [processFiles]
  )

  const openFilePicker = useCallback(() => {
    fileInputRef.current?.click()
  }, [])

  const abortUpload = useCallback(() => {
    abortRef.current = true
    actions.setLoading(false)
  }, [actions])

  return {
    fileInputRef,
    processFiles,
    handleFileInput,
    handleDrop,
    handlePaste,
    openFilePicker,
    abortUpload,
  }
}
