// ============================================================
// PDF to Excel - OCR & Settings Hook
// ============================================================

import { useCallback } from "react"
import { usePdfToExcelStore } from "@/store/pdfToExcelStore"
import type { OcrLanguage, OcrQuality, WorksheetMode, TableDetectionMode } from "@/types/pdfToExcel"
import { OCR_LANGUAGES } from "@/types/pdfToExcel"

export function usePdfExcelOCR() {
  const settings = usePdfToExcelStore((s) => s.settings)
  const updateSettings = usePdfToExcelStore((s) => s.actions.updateSettings)

  const setOcrEnabled = useCallback((enabled: boolean) => {
    updateSettings({ conversionMode: enabled ? "ocr" : "standard" })
  }, [updateSettings])

  const setOcrLanguage = useCallback((language: OcrLanguage) => {
    updateSettings({ ocrLanguage: language })
  }, [updateSettings])

  const setOcrQuality = useCallback((quality: OcrQuality) => {
    updateSettings({ ocrQuality: quality })
  }, [updateSettings])

  const setWorksheetMode = useCallback((mode: WorksheetMode) => {
    updateSettings({ worksheetMode: mode })
  }, [updateSettings])

  const setTableDetectionMode = useCallback((mode: TableDetectionMode) => {
    updateSettings({ tableDetectionMode: mode })
  }, [updateSettings])

  const setAutoFitColumns = useCallback((enabled: boolean) => {
    updateSettings({ columnOptions: { ...settings.columnOptions, autoFitColumns: enabled } })
  }, [settings.columnOptions, updateSettings])

  const setAutoRowHeight = useCallback((enabled: boolean) => {
    updateSettings({ columnOptions: { ...settings.columnOptions, autoRowHeight: enabled } })
  }, [settings.columnOptions, updateSettings])

  const setCustomColumnWidth = useCallback((width: number | null) => {
    updateSettings({ columnOptions: { ...settings.columnOptions, customColumnWidth: width, autoFitColumns: width === null } })
  }, [settings.columnOptions, updateSettings])

  const setFreezeHeaderRow = useCallback((enabled: boolean) => {
    updateSettings({ columnOptions: { ...settings.columnOptions, freezeHeaderRow: enabled } })
  }, [settings.columnOptions, updateSettings])

  return {
    settings,
    isOcrEnabled: settings.conversionMode === "ocr",
    ocrLanguage: settings.ocrLanguage,
    ocrQuality: settings.ocrQuality,
    worksheetMode: settings.worksheetMode,
    tableDetectionMode: settings.tableDetectionMode,
    columnOptions: settings.columnOptions,
    languages: OCR_LANGUAGES,
    setOcrEnabled,
    setOcrLanguage,
    setOcrQuality,
    setWorksheetMode,
    setTableDetectionMode,
    setAutoFitColumns,
    setAutoRowHeight,
    setCustomColumnWidth,
    setFreezeHeaderRow,
    togglePreserveColors: useCallback(() => updateSettings({ preserveColors: !settings.preserveColors }), [settings.preserveColors, updateSettings]),
    togglePreserveFonts: useCallback(() => updateSettings({ preserveFonts: !settings.preserveFonts }), [settings.preserveFonts, updateSettings]),
    togglePreserveBorders: useCallback(() => updateSettings({ preserveBorders: !settings.preserveBorders }), [settings.preserveBorders, updateSettings]),
    togglePreserveMergedCells: useCallback(() => updateSettings({ preserveMergedCells: !settings.preserveMergedCells }), [settings.preserveMergedCells, updateSettings]),
    togglePreserveHyperlinks: useCallback(() => updateSettings({ preserveHyperlinks: !settings.preserveHyperlinks }), [settings.preserveHyperlinks, updateSettings]),
  }
}
