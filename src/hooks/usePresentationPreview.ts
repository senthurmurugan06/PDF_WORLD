// ============================================================
// PPT to PDF - Preview Hook
// ============================================================

import { useCallback } from "react"
import { usePptToPdfStore } from "@/store/pptToPdfStore"

export function usePresentationPreview() {
  const showPreview = usePptToPdfStore((s) => s.showPreview)
  const previewFileId = usePptToPdfStore((s) => s.previewFileId)
  const previewSlideIndex = usePptToPdfStore((s) => s.previewSlideIndex)
  const presentations = usePptToPdfStore((s) => s.presentations)
  const openPreview = usePptToPdfStore((s) => s.actions.openPreview)
  const closePreview = usePptToPdfStore((s) => s.actions.closePreview)
  const setPreviewSlide = usePptToPdfStore((s) => s.actions.setPreviewSlide)

  const currentFile = presentations.find((p) => p.id === previewFileId) || null
  const currentSlides = currentFile?.slides || []

  const goToNext = useCallback(() => {
    if (previewSlideIndex < currentSlides.length - 1) {
      setPreviewSlide(previewSlideIndex + 1)
    }
  }, [previewSlideIndex, currentSlides.length, setPreviewSlide])

  const goToPrev = useCallback(() => {
    if (previewSlideIndex > 0) {
      setPreviewSlide(previewSlideIndex - 1)
    }
  }, [previewSlideIndex, setPreviewSlide])

  return {
    showPreview,
    currentFile,
    currentSlides,
    currentSlideIndex: previewSlideIndex,
    goToNext,
    goToPrev,
    openPreview,
    closePreview,
    setPreviewSlide,
  }
}
