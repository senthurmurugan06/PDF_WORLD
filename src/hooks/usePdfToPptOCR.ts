// ============================================================
// PDF to PowerPoint - OCR Hook
// ============================================================

import { useCallback } from "react"
import { usePdfToPptStore } from "@/store/pdfToPptStore"
import type { OcrLanguage, OcrQuality } from "@/types/pdfToPpt"
import { OCR_LANGUAGES } from "@/types/pdfToPpt"

export function usePdfToPptOCR() {
  const settings = usePdfToPptStore((s) => s.settings)
  const updateSettings = usePdfToPptStore((s) => s.actions.updateSettings)

  const setOcrEnabled = useCallback((enabled: boolean) => {
    updateSettings({ conversionMode: enabled ? "ocr" : "standard" })
  }, [updateSettings])

  const setOcrLanguage = useCallback((language: OcrLanguage) => {
    updateSettings({ ocrLanguage: language })
  }, [updateSettings])

  const setOcrQuality = useCallback((quality: OcrQuality) => {
    updateSettings({ ocrQuality: quality })
  }, [updateSettings])

  const setLayoutMode = useCallback((mode: "preserve" | "textOnly") => {
    updateSettings({ layoutMode: mode })
  }, [updateSettings])

  const setSlideSize = useCallback((size: "widescreen" | "standard" | "custom") => {
    updateSettings({ slideSize: size })
  }, [updateSettings])

  const setSlideLayout = useCallback((layout: "onePerPage" | "twoPerPage" | "fourPerPage" | "titleOnly" | "titleAndContent") => {
    updateSettings({ slideLayout: layout })
  }, [updateSettings])

  return {
    settings,
    isOcrEnabled: settings.conversionMode === "ocr",
    ocrLanguage: settings.ocrLanguage,
    ocrQuality: settings.ocrQuality,
    layoutMode: settings.layoutMode,
    slideSize: settings.slideSize,
    slideLayout: settings.slideLayout,
    languages: OCR_LANGUAGES,
    setOcrEnabled,
    setOcrLanguage,
    setOcrQuality,
    setLayoutMode,
    setSlideSize,
    setSlideLayout,
    togglePreserveTables: useCallback(() => updateSettings({ preserveTables: !settings.preserveTables }), [settings.preserveTables, updateSettings]),
    togglePreserveImages: useCallback(() => updateSettings({ preserveImages: !settings.preserveImages }), [settings.preserveImages, updateSettings]),
    togglePreserveLists: useCallback(() => updateSettings({ preserveLists: !settings.preserveLists }), [settings.preserveLists, updateSettings]),
    togglePreserveHyperlinks: useCallback(() => updateSettings({ preserveHyperlinks: !settings.preserveHyperlinks }), [settings.preserveHyperlinks, updateSettings]),
  }
}
