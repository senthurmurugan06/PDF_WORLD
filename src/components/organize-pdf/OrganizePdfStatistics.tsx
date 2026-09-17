// ============================================================
// Organize PDF - Statistics Bar Component
// ============================================================

import { useOrganizePdfStore } from "@/store/organizePdfStore"

export function OrganizePdfStatistics() {
  const stats = useOrganizePdfStore((s) => s.stats)
  const selectedPages = useOrganizePdfStore((s) => s.selectedPages)
  const activeDocumentId = useOrganizePdfStore((s) => s.activeDocumentId)
  const trash = useOrganizePdfStore((s) => s.trash)

  const selectedCount = activeDocumentId ? (selectedPages[activeDocumentId] || []).length : 0
  const docTrash = activeDocumentId ? trash.filter((t) => t.documentId === activeDocumentId).length : 0

  return (
    <div className="border-t border-border bg-muted/30 px-4 py-2 flex items-center gap-6 text-xs text-muted-foreground">
      <span>
        <strong className="text-foreground">Original:</strong> {stats.originalPages} pages
      </span>
      <span>
        <strong className="text-foreground">Current:</strong> {stats.currentPages} pages
      </span>
      {stats.deletedPages > 0 && (
        <span>
          <strong className="text-foreground">Deleted:</strong> {stats.deletedPages} pages
        </span>
      )}
      {stats.duplicatedPages > 0 && (
        <span>
          <strong className="text-foreground">Duplicated:</strong> {stats.duplicatedPages} pages
        </span>
      )}
      {selectedCount > 0 && (
        <span>
          <strong className="text-foreground">Selected:</strong> {selectedCount} pages
        </span>
      )}
      {docTrash > 0 && (
        <span>
          <strong className="text-foreground">Trash:</strong> {docTrash} pages
        </span>
      )}
      {stats.estimatedOutputSize > 0 && (
        <span>
          <strong className="text-foreground">Est. Size:</strong> {(stats.estimatedOutputSize / 1024 / 1024).toFixed(1)} MB
        </span>
      )}
    </div>
  )
}
