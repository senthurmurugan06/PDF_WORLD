import { useCallback } from "react"
import { useSignPdfStore } from "@/store/signPdfStore"
import type { AuditTrail } from "@/types/signPdf"

export function useAuditTrail() {
  const { auditTrail, actions } = useSignPdfStore((s) => ({
    auditTrail: s.auditTrail,
    actions: s.actions,
  }))

  const addEntry = useCallback(
    (action: string, signatureId?: string) => {
      actions.addAuditEntry(action, signatureId)
    },
    [actions]
  )

  const logDocumentOpened = useCallback(
    (documentName: string) => {
      addEntry(`document_opened: ${documentName}`)
    },
    [addEntry]
  )

  const logFieldPlaced = useCallback(
    (fieldType: string) => {
      addEntry(`field_placed: ${fieldType}`)
    },
    [addEntry]
  )

  const logFieldDeleted = useCallback(
    (fieldType: string) => {
      addEntry(`field_deleted: ${fieldType}`)
    },
    [addEntry]
  )

  const logDocumentExported = useCallback(
    () => {
      addEntry("document_exported")
    },
    [addEntry]
  )

  const logFieldSaved = useCallback(
    () => {
      addEntry("field_saved")
    },
    [addEntry]
  )

  const getFormattedTrail = useCallback((): AuditTrail => {
    return auditTrail
  }, [auditTrail])

  const clearTrail = useCallback(() => {
    actions.reset()
  }, [actions])

  return {
    auditTrail,
    addEntry,
    logDocumentOpened,
    logFieldPlaced,
    logFieldDeleted,
    logDocumentExported,
    logFieldSaved,
    getFormattedTrail,
    clearTrail,
  }
}
