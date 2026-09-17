// ============================================================
// Organize PDF - Main Organize Hook
// ============================================================

import { useCallback } from "react"
import { useOrganizePdfStore } from "@/store/organizePdfStore"

export function useOrganizePdf() {
  const documents = useOrganizePdfStore((s) => s.documents)
  const activeDocumentId = useOrganizePdfStore((s) => s.activeDocumentId)
  const selectedPages = useOrganizePdfStore((s) => s.selectedPages)
  const pageStates = useOrganizePdfStore((s) => s.pageStates)
  const pageOrder = useOrganizePdfStore((s) => s.pageOrder)
  const pageRotations = useOrganizePdfStore((s) => s.pageRotations)
  const settings = useOrganizePdfStore((s) => s.settings)
  const isProcessing = useOrganizePdfStore((s) => s.isProcessing)
  const error = useOrganizePdfStore((s) => s.error)
  const totalProgress = useOrganizePdfStore((s) => s.totalProgress)
  const currentMessage = useOrganizePdfStore((s) => s.currentMessage)
  const stats = useOrganizePdfStore((s) => s.stats)
  const trash = useOrganizePdfStore((s) => s.trash)

  const rotateSelectedPages = useOrganizePdfStore((s) => s.actions.rotateSelectedPages)
  const deleteSelectedPages = useOrganizePdfStore((s) => s.actions.deleteSelectedPages)
  const duplicateSelectedPages = useOrganizePdfStore((s) => s.actions.duplicateSelectedPages)
  const reorderPages = useOrganizePdfStore((s) => s.actions.reorderPages)
  const movePages = useOrganizePdfStore((s) => s.actions.movePages)
  const startProcessing = useOrganizePdfStore((s) => s.actions.startProcessing)
  const clearError = useOrganizePdfStore((s) => s.actions.clearError)

  const activeDocument = documents.find((d) => d.id === activeDocumentId) || null
  const currentSelected = activeDocumentId ? (selectedPages[activeDocumentId] || []) : []
  const currentOrder = activeDocumentId ? (pageOrder[activeDocumentId] || []) : []
  const currentRotations = activeDocumentId ? (pageRotations[activeDocumentId] || []) : []
  const currentStates = activeDocumentId ? (pageStates[activeDocumentId] || []) : []

  const hasDocuments = documents.filter((d) => d.status === "loaded").length > 0
  const hasSelection = currentSelected.length > 0
  const canProcess = hasDocuments && !isProcessing

  const handleRotate = useCallback(
    (degrees: number) => {
      if (activeDocumentId) rotateSelectedPages(activeDocumentId, degrees)
    },
    [activeDocumentId, rotateSelectedPages]
  )

  const handleDelete = useCallback(() => {
    if (activeDocumentId) deleteSelectedPages(activeDocumentId)
  }, [activeDocumentId, deleteSelectedPages])

  const handleDuplicate = useCallback(() => {
    if (activeDocumentId) duplicateSelectedPages(activeDocumentId)
  }, [activeDocumentId, duplicateSelectedPages])

  const handleReorder = useCallback(
    (fromIndex: number, toIndex: number) => {
      if (activeDocumentId) reorderPages(activeDocumentId, fromIndex, toIndex)
    },
    [activeDocumentId, reorderPages]
  )

  const handleMove = useCallback(
    (fromIndices: readonly number[], toIndex: number) => {
      if (activeDocumentId) movePages(activeDocumentId, fromIndices, toIndex)
    },
    [activeDocumentId, movePages]
  )

  return {
    documents,
    activeDocument,
    activeDocumentId,
    currentSelected,
    currentOrder,
    currentRotations,
    currentStates,
    settings,
    isProcessing,
    error,
    totalProgress,
    currentMessage,
    stats,
    trash,
    hasDocuments,
    hasSelection,
    canProcess,
    rotateSelectedPages: handleRotate,
    deleteSelectedPages: handleDelete,
    duplicateSelectedPages: handleDuplicate,
    reorderPages: handleReorder,
    movePages: handleMove,
    startProcessing,
    clearError,
  }
}
