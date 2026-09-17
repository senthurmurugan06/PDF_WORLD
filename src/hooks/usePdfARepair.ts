// ============================================================
// PDF to PDF/A - Repair Hook
// ============================================================

import { useCallback } from "react"
import { usePdfAToPdfStore } from "@/store/pdfAToPdfStore"

export function usePdfARepair() {
  const files = usePdfAToPdfStore((s) => s.files)
  const repairFile = usePdfAToPdfStore((s) => s.actions.repairFile)

  const canRepair = useCallback((fileId: string) => {
    const file = files.find((f) => f.id === fileId)
    return file?.status === "validated" && file.validationReport !== null && !file.validationReport.isValid
  }, [files])

  const getRepairStatus = useCallback((fileId: string) => {
    const file = files.find((f) => f.id === fileId)
    if (!file?.validationReport) return null
    return {
      isValid: file.validationReport.isValid,
      errors: file.validationReport.errors,
      warnings: file.validationReport.warnings,
      autoRepairsAvailable: file.validationReport.summary.autoRepairsAvailable,
    }
  }, [files])

  return {
    files,
    repairFile,
    canRepair,
    getRepairStatus,
  }
}
