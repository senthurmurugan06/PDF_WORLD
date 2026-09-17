// ============================================================
// JPG to PDF - Image Editor Hook
// ============================================================

import { useCallback } from "react"
import { useJPGToPdfStore } from "@/store/jpgToPdfStore"

export function useImageEditor() {
  const { images, selectedImageIds, actions } = useJPGToPdfStore()

  const selectedImage = selectedImageIds.length === 1
    ? images.find((img) => img.id === selectedImageIds[0])
    : null

  const rotateLeft = useCallback(() => {
    if (selectedImage) actions.rotateImage(selectedImage.id, -90)
  }, [selectedImage, actions])

  const rotateRight = useCallback(() => {
    if (selectedImage) actions.rotateImage(selectedImage.id, 90)
  }, [selectedImage, actions])

  const flipHorizontal = useCallback(() => {
    if (selectedImage) actions.flipImage(selectedImage.id, "horizontal")
  }, [selectedImage, actions])

  const flipVertical = useCallback(() => {
    if (selectedImage) actions.flipImage(selectedImage.id, "vertical")
  }, [selectedImage, actions])

  const updateBrightness = useCallback(
    (value: number) => {
      if (selectedImage) actions.updateImageEditorSettings(selectedImage.id, { brightness: value })
    },
    [selectedImage, actions]
  )

  const updateContrast = useCallback(
    (value: number) => {
      if (selectedImage) actions.updateImageEditorSettings(selectedImage.id, { contrast: value })
    },
    [selectedImage, actions]
  )

  const updateSaturation = useCallback(
    (value: number) => {
      if (selectedImage) actions.updateImageEditorSettings(selectedImage.id, { saturation: value })
    },
    [selectedImage, actions]
  )

  const updateBlur = useCallback(
    (value: number) => {
      if (selectedImage) actions.updateImageEditorSettings(selectedImage.id, { blur: value })
    },
    [selectedImage, actions]
  )

  const updateSharpen = useCallback(
    (value: number) => {
      if (selectedImage) actions.updateImageEditorSettings(selectedImage.id, { sharpen: value })
    },
    [selectedImage, actions]
  )

  const toggleGrayscale = useCallback(() => {
    if (selectedImage) {
      actions.updateImageEditorSettings(selectedImage.id, {
        grayscale: !selectedImage.editorSettings.grayscale,
      })
    }
  }, [selectedImage, actions])

  const toggleSepia = useCallback(() => {
    if (selectedImage) {
      actions.updateImageEditorSettings(selectedImage.id, {
        sepia: !selectedImage.editorSettings.sepia,
      })
    }
  }, [selectedImage, actions])

  const toggleInvert = useCallback(() => {
    if (selectedImage) {
      actions.updateImageEditorSettings(selectedImage.id, {
        invert: !selectedImage.editorSettings.invert,
      })
    }
  }, [selectedImage, actions])

  const resetEdits = useCallback(() => {
    if (selectedImage) actions.resetImageEditorSettings(selectedImage.id)
  }, [selectedImage, actions])

  const bulkRotateLeft = useCallback(() => {
    actions.bulkRotate(-90)
  }, [actions])

  const bulkRotateRight = useCallback(() => {
    actions.bulkRotate(90)
  }, [actions])

  return {
    selectedImage,
    selectedImageIds,
    rotateLeft,
    rotateRight,
    flipHorizontal,
    flipVertical,
    updateBrightness,
    updateContrast,
    updateSaturation,
    updateBlur,
    updateSharpen,
    toggleGrayscale,
    toggleSepia,
    toggleInvert,
    resetEdits,
    bulkRotateLeft,
    bulkRotateRight,
  }
}
