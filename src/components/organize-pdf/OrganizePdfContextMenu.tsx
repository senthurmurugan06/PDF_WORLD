// ============================================================
// Organize PDF - Context Menu Component
// ============================================================

import { useEffect, useCallback } from "react"
import { useOrganizePdfStore } from "@/store/organizePdfStore"

export function OrganizePdfContextMenu() {
  const contextMenu = useOrganizePdfStore((s) => s.contextMenu)
  const closeContextMenu = useOrganizePdfStore((s) => s.actions.closeContextMenu)
  const rotateSelectedPages = useOrganizePdfStore((s) => s.actions.rotateSelectedPages)
  const duplicateSelectedPages = useOrganizePdfStore((s) => s.actions.duplicateSelectedPages)
  const deleteSelectedPages = useOrganizePdfStore((s) => s.actions.deleteSelectedPages)
  const togglePageSelection = useOrganizePdfStore((s) => s.actions.togglePageSelection)
  const selectAllPages = useOrganizePdfStore((s) => s.actions.selectAllPages)
  const reorderPages = useOrganizePdfStore((s) => s.actions.reorderPages)
  const documents = useOrganizePdfStore((s) => s.documents)
  const pageOrder = useOrganizePdfStore((s) => s.pageOrder)

  useEffect(() => {
    const handleClick = () => closeContextMenu()
    if (contextMenu.isOpen) {
      window.addEventListener("click", handleClick)
      return () => window.removeEventListener("click", handleClick)
    }
  }, [contextMenu.isOpen, closeContextMenu])

  const handleAction = useCallback(
    (action: string) => {
      const { docId, pageIndex } = contextMenu
      if (!docId) return

      switch (action) {
        case "rotate-left":
          togglePageSelection(docId, pageIndex)
          rotateSelectedPages(docId, -90)
          break
        case "rotate-right":
          togglePageSelection(docId, pageIndex)
          rotateSelectedPages(docId, 90)
          break
        case "duplicate":
          togglePageSelection(docId, pageIndex)
          duplicateSelectedPages(docId)
          break
        case "delete":
          togglePageSelection(docId, pageIndex)
          deleteSelectedPages(docId)
          break
        case "select-all":
          selectAllPages(docId)
          break
        case "move-to-start":
          reorderPages(docId, pageIndex, 0)
          break
        case "move-to-end": {
          const doc = documents.find((d) => d.id === docId)
          const order = pageOrder[docId] || []
          if (doc) reorderPages(docId, pageIndex, order.length)
          break
        }
      }
      closeContextMenu()
    },
    [contextMenu, closeContextMenu, rotateSelectedPages, duplicateSelectedPages, deleteSelectedPages, togglePageSelection, selectAllPages, reorderPages, documents, pageOrder]
  )

  if (!contextMenu.isOpen) return null

  const menuItems = [
    { label: "↺ Rotate Left 90°", action: "rotate-left" },
    { label: "↻ Rotate Right 90°", action: "rotate-right" },
    { label: "-divider" },
    { label: "⧉ Duplicate", action: "duplicate" },
    { label: "✕ Delete", action: "delete", destructive: true },
    { label: "divider" },
    { label: "◀ Move to Start", action: "move-to-start" },
    { label: "▶ Move to End", action: "move-to-end" },
    { label: "divider" },
    { label: "☑ Select All", action: "select-all" },
  ]

  return (
    <div
      className="fixed z-[100] bg-background border border-border rounded-lg shadow-lg py-1 min-w-[180px]"
      style={{ left: contextMenu.x, top: contextMenu.y }}
      onClick={(e) => e.stopPropagation()}
    >
      {menuItems.map((item, i) =>
        item.label === "divider" ? (
          <div key={`d-${i}`} className="h-px bg-border my-1" />
        ) : (
          <button
            key={item.action}
            className={`w-full text-left px-3 py-1.5 text-sm hover:bg-accent transition-colors ${
              (item as { destructive?: boolean }).destructive ? "text-destructive" : ""
            }`}
            onClick={() => item.action && handleAction(item.action)}
          >
            {item.label}
          </button>
        )
      )}
    </div>
  )
}
