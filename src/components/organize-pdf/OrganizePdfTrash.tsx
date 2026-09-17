// ============================================================
// Organize PDF - Trash Panel Component
// ============================================================

import { Button } from "@/components/ui/button"
import { ScrollArea } from "@/components/ui/scroll-area"
import { useOrganizePdfStore } from "@/store/organizePdfStore"

interface OrganizePdfTrashProps {
  isVisible: boolean
  onClose: () => void
}

export function OrganizePdfTrash({ isVisible, onClose }: OrganizePdfTrashProps) {
  const trash = useOrganizePdfStore((s) => s.trash)
  const activeDocumentId = useOrganizePdfStore((s) => s.activeDocumentId)
  const restorePage = useOrganizePdfStore((s) => s.actions.restorePage)
  const restoreAllPages = useOrganizePdfStore((s) => s.actions.restoreAllPages)
  const clearTrash = useOrganizePdfStore((s) => s.actions.clearTrash)

  const docTrash = activeDocumentId
    ? trash.filter((t) => t.documentId === activeDocumentId)
    : []

  if (!isVisible) return null

  return (
    <div className="w-72 flex-shrink-0 border-l border-border bg-background flex flex-col h-full overflow-hidden">
      <div className="flex items-center justify-between p-3 border-b border-border">
        <h3 className="text-sm font-medium">Trash ({docTrash.length})</h3>
        <Button variant="ghost" size="sm" onClick={onClose}>
          ✕
        </Button>
      </div>

      <ScrollArea className="flex-1">
        <div className="p-2">
          {docTrash.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <p className="text-sm">Trash is empty</p>
              <p className="text-xs mt-1">Deleted pages will appear here</p>
            </div>
          ) : (
            <div className="space-y-1">
              {docTrash.map((entry) => (
                <div
                  key={`${entry.documentId}-${entry.pageIndex}`}
                  className="flex items-center justify-between text-xs p-2 bg-red-50 rounded-md border border-red-200"
                >
                  <div className="flex items-center gap-2">
                    {entry.thumbnail ? (
                      <img
                        src={entry.thumbnail}
                        alt={`Page ${entry.pageIndex + 1}`}
                        className="w-8 h-10 object-cover rounded"
                      />
                    ) : (
                      <div className="w-8 h-10 bg-muted rounded flex items-center justify-center text-muted-foreground text-xs">
                        {entry.pageIndex + 1}
                      </div>
                    )}
                    <div>
                      <p className="font-medium">Page {entry.pageIndex + 1}</p>
                      <p className="text-muted-foreground">
                        {new Date(entry.removedAt).toLocaleTimeString()}
                      </p>
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-6 w-6 p-0 text-green-600"
                    onClick={() => restorePage(entry.documentId, entry.pageIndex)}
                  >
                    ↩
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>
      </ScrollArea>

      {docTrash.length > 0 && (
        <div className="p-3 border-t border-border space-y-2">
          {activeDocumentId && (
            <Button
              variant="outline"
              size="sm"
              className="w-full"
              onClick={() => restoreAllPages(activeDocumentId)}
            >
              ↩ Restore All
            </Button>
          )}
          <Button
            variant="destructive"
            size="sm"
            className="w-full"
            onClick={clearTrash}
          >
            🗑 Clear Trash
          </Button>
        </div>
      )}
    </div>
  )
}
