// ============================================================
// Scan to PDF - OCR Hook
// ============================================================

import { useCallback, useState } from "react"
import { useScanPdfStore } from "@/store/scanPdfStore"
import { getOcrEngine } from "@/lib/ocrProcessingEngine"
import type { ScanOcrLanguage } from "@/types/scanToPdf"

export function useScanOcr() {
  const pages = useScanPdfStore((s) => s.pages)
  const ocrSettings = useScanPdfStore((s) => s.settings.ocr)
  const runOcrOnPage = useScanPdfStore((s) => s.actions.runOcrOnPage)
  const runOcrOnAllPages = useScanPdfStore((s) => s.actions.runOcrOnAllPages)
  const cancelOcr = useScanPdfStore((s) => s.actions.cancelOcr)
  const updateOcrSettings = useScanPdfStore((s) => s.actions.updateOcrSettings)
  const [isInitializing, setIsInitializing] = useState(false)

  // Initialize OCR engine
  const initializeOcr = useCallback(async (language?: ScanOcrLanguage) => {
    setIsInitializing(true)
    try {
      const ocr = getOcrEngine()
      await ocr.initialize(language ?? ocrSettings.language)
    } finally {
      setIsInitializing(false)
    }
  }, [ocrSettings.language])

  // Run OCR on a single page
  const recognizePage = useCallback(
    async (pageId: string) => {
      if (!getOcrEngine().isInitialized) {
        await initializeOcr()
      }
      await runOcrOnPage(pageId)
    },
    [initializeOcr, runOcrOnPage]
  )

  // Run OCR on all pages
  const recognizeAll = useCallback(async () => {
    if (!getOcrEngine().isInitialized) {
      await initializeOcr()
    }
    await runOcrOnAllPages()
  }, [initializeOcr, runOcrOnAllPages])

  // Get OCR result for a page
  const getPageOcrText = useCallback(
    (pageId: string): string | null => {
      const page = pages.find((p) => p.id === pageId)
      return page?.ocrText ?? null
    },
    [pages]
  )

  // Get OCR status summary
  const getOcrStatus = useCallback(() => {
    const total = pages.length
    const done = pages.filter((p) => p.ocrStatus === "done").length
    const running = pages.filter((p) => p.ocrStatus === "running").length
    const failed = pages.filter((p) => p.ocrStatus === "error").length
    const pending = total - done - running - failed

    return { total, done, running, failed, pending }
  }, [pages])

  return {
    ocrSettings,
    isInitializing,
    initializeOcr,
    recognizePage,
    recognizeAll,
    cancelOcr,
    getPageOcrText,
    getOcrStatus,
    updateOcrSettings,
  }
}
