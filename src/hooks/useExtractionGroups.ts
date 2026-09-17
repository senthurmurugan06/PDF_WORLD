// ============================================================
// Extract Pages - Extraction Groups Hook
// ============================================================

import { useCallback } from "react"
import { useExtractPagesStore } from "@/store/extractPagesStore"

export function useExtractionGroups(docId: string | null) {
  const groups = useExtractPagesStore((s) => s.groups)
  const selectedPages = useExtractPagesStore((s) => s.selectedPages)
  const createGroup = useExtractPagesStore((s) => s.actions.createGroup)
  const deleteGroup = useExtractPagesStore((s) => s.actions.deleteGroup)
  const renameGroup = useExtractPagesStore((s) => s.actions.renameGroup)
  const movePagesToGroup = useExtractPagesStore((s) => s.actions.movePagesToGroup)

  const docGroups = docId ? groups[docId] || [] : []
  const currentSelected = docId ? selectedPages[docId] || [] : []

  const handleCreateGroup = useCallback(
    (name: string) => {
      if (docId && currentSelected.length > 0) {
        createGroup(docId, name, currentSelected)
      }
    },
    [docId, currentSelected, createGroup]
  )

  const handleDeleteGroup = useCallback(
    (groupId: string) => {
      if (docId) deleteGroup(docId, groupId)
    },
    [docId, deleteGroup]
  )

  const handleRenameGroup = useCallback(
    (groupId: string, name: string) => {
      if (docId) renameGroup(docId, groupId, name)
    },
    [docId, renameGroup]
  )

  const handleMoveToGroup = useCallback(
    (groupId: string) => {
      if (docId && currentSelected.length > 0) {
        movePagesToGroup(docId, currentSelected, groupId)
      }
    },
    [docId, currentSelected, movePagesToGroup]
  )

  return {
    groups: docGroups,
    selectedPages: currentSelected,
    createGroup: handleCreateGroup,
    deleteGroup: handleDeleteGroup,
    renameGroup: handleRenameGroup,
    moveToGroup: handleMoveToGroup,
  }
}
