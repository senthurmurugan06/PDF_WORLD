// ============================================================
// Scan to PDF - PDF Generation Hook
// ============================================================

import { useCallback } from "react"
import { useScanPdfStore } from "@/store/scanPdfStore"

export function usePdfGeneration() {
  const startProcessing = useScanPdfStore((s) => s.actions.startProcessing)
  const cancelProcessing = useScanPdfStore((s) => s.actions.cancelProcessing)
  const isProcessing = useScanPdfStore((s) => s.isProcessing)
  const processingStatus = useScanPdfStore((s) => s.processingStatus)
  const lastResult = useScanPdfStore((s) => s.lastResult)
  const clearResult = useScanPdfStore((s) => s.actions.clearResult)
  const pages = useScanPdfStore((s) => s.pages)

  // Generate PDF
  const generatePdf = useCallback(async () => {
    await startProcessing()
  }, [startProcessing])

  // Download the generated PDF
  const downloadPdf = useCallback(
    (fileName?: string) => {
      if (!lastResult) return

      const a = document.createElement("a")
      a.href = lastResult.url
      a.download = fileName ?? `scan-${Date.now()}.pdf`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
    },
    [lastResult]
  )

  // Open PDF in new tab
  const openPdf = useCallback(() => {
    if (!lastResult) return
    window.open(lastResult.url, "_blank")
  }, [lastResult])

  // Get estimated file size
  const getEstimatedSize = useCallback(() => {
    const pageCount = pages.length
    const avgWidth = pages.reduce((sum, p) => sum + p.width, 0) / (pageCount || 1)
    const avgHeight = pages.reduce((sum, p) => sum + p.height, 0) / (pageCount || 1)
    const state = useScanPdfStore.getState()
    const compression = state.settings.output.compression

    // Rough estimate
    const qualityMap = { none: 1, low: 0.92, medium: 0.8, high: 0.65, maximum: 0.5 }
    const baseSize = avgWidth * avgHeight * 3 * (qualityMap[compression] ?? 0.8) * 0.3
    return Math.round(baseSize * pageCount)
  }, [pages])

  return {
    isProcessing,
    processingStatus,
    lastResult,
    generatePdf,
    cancelProcessing,
    downloadPdf,
    openPdf,
    clearResult,
    getEstimatedSize,
    pageCount: pages.length,
  }
}
