// ============================================================
// Scan to PDF - Main Hook
// ============================================================

import { useCallback, useEffect } from "react"
import { useScanPdfStore } from "@/store/scanPdfStore"

export function useScanPdf() {
  const pages = useScanPdfStore((s) => s.pages)
  const activePageId = useScanPdfStore((s) => s.activePageId)
  const selectedPageIds = useScanPdfStore((s) => s.selectedPageIds)
  const isProcessing = useScanPdfStore((s) => s.isProcessing)
  const lastResult = useScanPdfStore((s) => s.lastResult)
  const error = useScanPdfStore((s) => s.error)
  const settings = useScanPdfStore((s) => s.settings)
  const viewMode = useScanPdfStore((s) => s.viewMode)
  const zoom = useScanPdfStore((s) => s.zoom)
  const showSettings = useScanPdfStore((s) => s.showSettings)
  const showOcrPanel = useScanPdfStore((s) => s.showOcrPanel)
  const showCamera = useScanPdfStore((s) => s.showCamera)

  const removePage = useScanPdfStore((s) => s.actions.removePage)
  const removePages = useScanPdfStore((s) => s.actions.removePages)
  const clearPages = useScanPdfStore((s) => s.actions.clearPages)
  const reorderPages = useScanPdfStore((s) => s.actions.reorderPages)
  const duplicatePage = useScanPdfStore((s) => s.actions.duplicatePage)
  const rotatePage = useScanPdfStore((s) => s.actions.rotatePage)
  const selectAllPages = useScanPdfStore((s) => s.actions.selectAllPages)
  const deselectAllPages = useScanPdfStore((s) => s.actions.deselectAllPages)
  const setActivePage = useScanPdfStore((s) => s.actions.setActivePage)
  const togglePageSelection = useScanPdfStore((s) => s.actions.togglePageSelection)
  const setViewMode = useScanPdfStore((s) => s.actions.setViewMode)
  const setZoom = useScanPdfStore((s) => s.actions.setZoom)
  const toggleSettings = useScanPdfStore((s) => s.actions.toggleSettings)
  const toggleOcrPanel = useScanPdfStore((s) => s.actions.toggleOcrPanel)
  const toggleCamera = useScanPdfStore((s) => s.actions.toggleCamera)
  const clearError = useScanPdfStore((s) => s.actions.clearError)
  const reset = useScanPdfStore((s) => s.actions.reset)
  const startProcessing = useScanPdfStore((s) => s.actions.startProcessing)

  // Derived state
  const hasPages = pages.length > 0
  const hasSelection = selectedPageIds.length > 0
  const activePage = pages.find((p) => p.id === activePageId) ?? null
  const selectedPages = pages.filter((p) => selectedPageIds.includes(p.id))
  const canProcess = hasPages && !isProcessing

  // Delete selected pages
  const deleteSelected = useCallback(() => {
    if (selectedPageIds.length > 0) {
      removePages(selectedPageIds)
    }
  }, [selectedPageIds, removePages])

  // Rotate selected pages
  const rotateSelected = useCallback(
    (degrees: number) => {
      for (const pageId of selectedPageIds) {
        rotatePage(pageId, degrees)
      }
    },
    [selectedPageIds, rotatePage]
  )

  // Export/download result
  const downloadResult = useCallback(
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

  // Keyboard shortcuts
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const isCtrl = e.ctrlKey || e.metaKey

      if (e.key === "Delete" || e.key === "Backspace") {
        if (hasSelection && !isProcessing) {
          e.preventDefault()
          deleteSelected()
        }
      }

      if (isCtrl && e.key === "a") {
        if (hasPages && !isProcessing) {
          e.preventDefault()
          selectAllPages()
        }
      }

      if (isCtrl && e.key === "s") {
        if (lastResult) {
          e.preventDefault()
          downloadResult()
        }
      }
    }

    window.addEventListener("keydown", handler)
    return () => window.removeEventListener("keydown", handler)
  }, [
    hasSelection,
    hasPages,
    isProcessing,
    lastResult,
    deleteSelected,
    selectAllPages,
    downloadResult,
  ])

  return {
    pages,
    activePageId,
    activePage,
    selectedPageIds,
    selectedPages,
    hasPages,
    hasSelection,
    isProcessing,
    lastResult,
    error,
    settings,
    viewMode,
    zoom,
    showSettings,
    showOcrPanel,
    showCamera,
    canProcess,
    removePage,
    removePages,
    clearPages,
    reorderPages,
    duplicatePage,
    rotatePage,
    rotateSelected,
    deleteSelected,
    selectAllPages,
    deselectAllPages,
    setActivePage,
    togglePageSelection,
    setViewMode,
    setZoom,
    toggleSettings,
    toggleOcrPanel,
    toggleCamera,
    clearError,
    reset,
    startProcessing,
    downloadResult,
  }
}
