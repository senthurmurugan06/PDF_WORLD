// ============================================================
// Scan to PDF - Image Processing Hook
// ============================================================

import { useCallback, useRef } from "react"
import { useScanPdfStore } from "@/store/scanPdfStore"
import {
  ClientImageProcessingEngine,
  type ImageProcessingEngine,
} from "@/lib/imageProcessingEngine"
import type { EnhancementSettings, ImageFilter, DocumentCorners } from "@/types/scanToPdf"

const engine: ImageProcessingEngine = new ClientImageProcessingEngine()

export function useImageProcessing() {
  const pages = useScanPdfStore((s) => s.pages)
  const updatePageEnhancement = useScanPdfStore(
    (s) => s.actions.updatePageEnhancement
  )
  const updatePageFilter = useScanPdfStore((s) => s.actions.updatePageFilter)
  const updatePageDetection = useScanPdfStore(
    (s) => s.actions.updatePageDetection
  )
  const setProcessedImage = useScanPdfStore(
    (s) => s.actions.setProcessedImage
  )
  const incrementPageRotation = useScanPdfStore(
    (s) => s.actions.incrementPageRotation
  )
  const isProcessingRef = useRef(false)

  // Apply enhancement to a specific page
  const applyEnhancement = useCallback(
    async (pageId: string, enhancement: EnhancementSettings) => {
      const page = pages.find((p) => p.id === pageId)
      if (!page || isProcessingRef.current) return

      isProcessingRef.current = true
      try {
        const processed = await engine.enhance(page.originalImage, enhancement)
        updatePageEnhancement(pageId, enhancement)
        return processed
      } finally {
        isProcessingRef.current = false
      }
    },
    [pages, updatePageEnhancement]
  )

  // Apply filter to a specific page
  const applyFilter = useCallback(
    async (pageId: string, filter: ImageFilter) => {
      const page = pages.find((p) => p.id === pageId)
      if (!page || isProcessingRef.current) return

      isProcessingRef.current = true
      try {
        const processed = await engine.applyFilter(page.originalImage, filter)
        updatePageFilter(pageId, filter)
        return processed
      } finally {
        isProcessingRef.current = false
      }
    },
    [pages, updatePageFilter]
  )

  // Auto-crop a page
  const autoCrop = useCallback(async (pageId: string) => {
    const page = useScanPdfStore.getState().pages.find((p) => p.id === pageId)
    if (!page || isProcessingRef.current) return

    isProcessingRef.current = true
    try {
      const processed = await engine.autoCrop(page.originalImage)
      setProcessedImage(pageId, processed)
      return processed
    } finally {
      isProcessingRef.current = false
    }
  }, [setProcessedImage])

  // Rotate a page image
  const rotateImage = useCallback(async (pageId: string, degrees: number) => {
    const page = useScanPdfStore.getState().pages.find((p) => p.id === pageId)
    if (!page || isProcessingRef.current) return

    isProcessingRef.current = true
    try {
      const processed = await engine.rotate(page.originalImage, degrees)
      setProcessedImage(pageId, processed)
      incrementPageRotation(pageId, degrees)
      return processed
    } finally {
      isProcessingRef.current = false
    }
  }, [setProcessedImage, incrementPageRotation])

  // Flip a page image
  const flipImage = useCallback(
    async (pageId: string, horizontal: boolean) => {
      const page = useScanPdfStore.getState().pages.find((p) => p.id === pageId)
      if (!page || isProcessingRef.current) return

      isProcessingRef.current = true
      try {
        const processed = await engine.flip(page.originalImage, horizontal)
        setProcessedImage(pageId, processed)
        return processed
      } finally {
        isProcessingRef.current = false
      }
    },
    [setProcessedImage]
  )

  // Perspective correct a page
  const perspectiveCorrect = useCallback(
    async (pageId: string, corners: DocumentCorners) => {
      const page = useScanPdfStore.getState().pages.find((p) => p.id === pageId)
      if (!page || isProcessingRef.current) return

      isProcessingRef.current = true
      try {
        const processed = await engine.perspectiveCorrect(
          page.originalImage,
          corners,
          page.width,
          page.height
        )
        updatePageDetection(pageId, corners, "manual")
        return processed
      } finally {
        isProcessingRef.current = false
      }
    },
    [updatePageDetection]
  )

  // Detect document borders
  const detectDocument = useCallback(
    async (pageId: string) => {
      const page = useScanPdfStore.getState().pages.find((p) => p.id === pageId)
      if (!page) return

      updatePageDetection(pageId, null, "none")

      try {
        // Use the capture engine for detection
        const { ClientDocumentCaptureEngine } = await import(
          "@/lib/documentCaptureEngine"
        )
        const captureEng = new ClientDocumentCaptureEngine()
        const corners = await captureEng.detectDocument(page.originalImage)

        if (corners) {
          updatePageDetection(pageId, corners, "detected")
        } else {
          updatePageDetection(pageId, null, "failed")
        }

        return corners
      } catch {
        updatePageDetection(pageId, null, "failed")
        return null
      }
    },
    [updatePageDetection]
  )

  // Remove background
  const removeBackground = useCallback(async (pageId: string) => {
    const page = useScanPdfStore.getState().pages.find((p) => p.id === pageId)
    if (!page || isProcessingRef.current) return

    isProcessingRef.current = true
    try {
      return await engine.removeBackground(page.originalImage)
    } finally {
      isProcessingRef.current = false
    }
  }, [])

  // Remove shadow
  const removeShadow = useCallback(async (pageId: string) => {
    const page = useScanPdfStore.getState().pages.find((p) => p.id === pageId)
    if (!page || isProcessingRef.current) return

    isProcessingRef.current = true
    try {
      return await engine.removeShadow(page.originalImage)
    } finally {
      isProcessingRef.current = false
    }
  }, [])

  return {
    applyEnhancement,
    applyFilter,
    autoCrop,
    rotateImage,
    flipImage,
    perspectiveCorrect,
    detectDocument,
    removeBackground,
    removeShadow,
  }
}
