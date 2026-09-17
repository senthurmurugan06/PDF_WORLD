// ============================================================
// PDF to Word - OCR Hook
// ============================================================

import { useCallback, useRef, useState } from "react"
import { usePdfToWordStore } from "@/store/pdfToWordStore"
import type { OcrLanguage, OcrQuality } from "@/types/pdfToWord"
import { OCR_LANGUAGES } from "@/types/pdfToWord"

export function useOCR() {
  const settings = usePdfToWordStore((s) => s.settings)
  const updateSettings = usePdfToWordStore((s) => s.actions.updateSettings)
  const [ocrProgress, setOcrProgress] = useState(0)
  const [ocrMessage, setOcrMessage] = useState("")
  const [isOcrReady, _setIsOcrReady] = useState(false)
  const abortRef = useRef<AbortController | null>(null)

  const setOcrEnabled = useCallback(
    (enabled: boolean) => {
      updateSettings({
        conversionMode: enabled ? "ocr" : "standard",
      })
    },
    [updateSettings]
  )

  const setOcrLanguage = useCallback(
    (language: OcrLanguage) => {
      updateSettings({ ocrLanguage: language })
    },
    [updateSettings]
  )

  const setOcrQuality = useCallback(
    (quality: OcrQuality) => {
      updateSettings({ ocrQuality: quality })
    },
    [updateSettings]
  )

  const setLayoutMode = useCallback(
    (mode: "preserve" | "textOnly") => {
      updateSettings({ layoutMode: mode })
    },
    [updateSettings]
  )

  const togglePreserveTables = useCallback(() => {
    updateSettings({ preserveTables: !settings.preserveTables })
  }, [settings.preserveTables, updateSettings])

  const togglePreserveImages = useCallback(() => {
    updateSettings({ preserveImages: !settings.preserveImages })
  }, [settings.preserveImages, updateSettings])

  const togglePreserveLists = useCallback(() => {
    updateSettings({ preserveLists: !settings.preserveLists })
  }, [settings.preserveLists, updateSettings])

  const togglePreserveHyperlinks = useCallback(() => {
    updateSettings({ preserveHyperlinks: !settings.preserveHyperlinks })
  }, [settings.preserveHyperlinks, updateSettings])

  const togglePreserveHeadersFooters = useCallback(() => {
    updateSettings({ preserveHeadersFooters: !settings.preserveHeadersFooters })
  }, [settings.preserveHeadersFooters, updateSettings])

  const cancel = useCallback(() => {
    abortRef.current?.abort()
    setOcrProgress(0)
    setOcrMessage("")
  }, [])

  return {
    settings,
    ocrProgress,
    ocrMessage,
    isOcrReady,
    isOcrEnabled: settings.conversionMode === "ocr",
    ocrLanguage: settings.ocrLanguage,
    ocrQuality: settings.ocrQuality,
    layoutMode: settings.layoutMode,
    languages: OCR_LANGUAGES,
    setOcrEnabled,
    setOcrLanguage,
    setOcrQuality,
    setLayoutMode,
    togglePreserveTables,
    togglePreserveImages,
    togglePreserveLists,
    togglePreserveHyperlinks,
    togglePreserveHeadersFooters,
    cancel,
  }
}
