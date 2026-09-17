// ============================================================
// PDF to PDF/A - Validation Hook
// ============================================================

import { useCallback } from "react"
import { usePdfAToPdfStore } from "@/store/pdfAToPdfStore"

export function usePdfAValidation() {
  const files = usePdfAToPdfStore((s) => s.files)
  const isValidating = usePdfAToPdfStore((s) => s.isValidating)
  const currentValidationReport = usePdfAToPdfStore((s) => s.currentValidationReport)
  const validateFile = usePdfAToPdfStore((s) => s.actions.validateFile)

  const getValidationStatus = useCallback((fileId: string) => {
    const file = files.find((f) => f.id === fileId)
    if (!file) return null
    return {
      status: file.status,
      report: file.validationReport,
    }
  }, [files])

  const canValidate = useCallback((fileId: string) => {
    const file = files.find((f) => f.id === fileId)
    return file?.status === "loaded"
  }, [files])

  return {
    files,
    isValidating,
    currentValidationReport,
    validateFile,
    getValidationStatus,
    canValidate,
  }
}
