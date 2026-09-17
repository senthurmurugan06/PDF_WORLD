// ============================================================
// Organize PDF - Inspector Panel Component
// ============================================================

import { Button } from "@/components/ui/button"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Separator } from "@/components/ui/separator"
import { useOrganizePdfStore } from "@/store/organizePdfStore"

interface OrganizePdfInspectorProps {
  isVisible: boolean
  onClose: () => void
}

export function OrganizePdfInspector({ isVisible, onClose }: OrganizePdfInspectorProps) {
  const documents = useOrganizePdfStore((s) => s.documents)
  const activeDocumentId = useOrganizePdfStore((s) => s.activeDocumentId)
  const pageOrder = useOrganizePdfStore((s) => s.pageOrder)
  const pageRotations = useOrganizePdfStore((s) => s.pageRotations)
  const pageStates = useOrganizePdfStore((s) => s.pageStates)

  const doc = documents.find((d) => d.id === activeDocumentId) || null
  const order = activeDocumentId ? (pageOrder[activeDocumentId] || []) : []
  const rotations = activeDocumentId ? (pageRotations[activeDocumentId] || []) : []
  const states = activeDocumentId ? (pageStates[activeDocumentId] || []) : []
  const currentPages = order.filter((idx) => states[idx] !== "removed").length
  const deletedPages = states.filter((s) => s === "removed").length

  if (!isVisible || !doc) return null

  return (
    <div className="w-72 flex-shrink-0 border-l border-border bg-background flex flex-col h-full overflow-hidden">
      <div className="flex items-center justify-between p-3 border-b border-border">
        <h3 className="text-sm font-medium">Document Inspector</h3>
        <Button variant="ghost" size="sm" onClick={onClose}>
          ✕
        </Button>
      </div>

      <ScrollArea className="flex-1">
        <div className="p-4 space-y-4">
          {/* Document Info */}
          <div className="space-y-2">
            <h4 className="text-xs font-medium text-muted-foreground">Document</h4>
            <div className="space-y-1 text-xs">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Name:</span>
                <span className="font-medium truncate ml-2 max-w-[160px]">{doc.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Size:</span>
                <span className="font-medium">{(doc.size / 1024 / 1024).toFixed(2)} MB</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Original Pages:</span>
                <span className="font-medium">{doc.pageCount}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Current Pages:</span>
                <span className="font-medium">{currentPages}</span>
              </div>
              {deletedPages > 0 && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Deleted:</span>
                  <span className="font-medium text-destructive">{deletedPages}</span>
                </div>
              )}
            </div>
          </div>

          <Separator />

          {/* Metadata */}
          <div className="space-y-2">
            <h4 className="text-xs font-medium text-muted-foreground">Metadata</h4>
            <div className="space-y-1 text-xs">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Title:</span>
                <span className="font-medium truncate ml-2 max-w-[160px]">{doc.metadata.title || "N/A"}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Author:</span>
                <span className="font-medium truncate ml-2 max-w-[160px]">{doc.metadata.author || "N/A"}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Subject:</span>
                <span className="font-medium truncate ml-2 max-w-[160px]">{doc.metadata.subject || "N/A"}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Keywords:</span>
                <span className="font-medium truncate ml-2 max-w-[160px]">
                  {doc.metadata.keywords.length > 0 ? doc.metadata.keywords.join(", ") : "N/A"}
                </span>
              </div>
              {doc.metadata.creationDate && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Created:</span>
                  <span className="font-medium">{doc.metadata.creationDate.toLocaleDateString()}</span>
                </div>
              )}
              {doc.metadata.modificationDate && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Modified:</span>
                  <span className="font-medium">{doc.metadata.modificationDate.toLocaleDateString()}</span>
                </div>
              )}
            </div>
          </div>

          <Separator />

          {/* Bookmarks */}
          {doc.bookmarks.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-xs font-medium text-muted-foreground">Bookmarks ({doc.bookmarks.length})</h4>
              <div className="space-y-1 max-h-40 overflow-y-auto">
                {doc.bookmarks.map((bookmark, i) => (
                  <div
                    key={i}
                    className="text-xs p-1.5 bg-muted/30 rounded flex items-center gap-2"
                    style={{ paddingLeft: `${bookmark.level * 12 + 6}px` }}
                  >
                    <span className="truncate">{bookmark.title}</span>
                    <span className="text-muted-foreground ml-auto">p.{bookmark.pageIndex + 1}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <Separator />

          {/* Page Sizes */}
          <div className="space-y-2">
            <h4 className="text-xs font-medium text-muted-foreground">Page Dimensions</h4>
            <div className="space-y-1 max-h-40 overflow-y-auto">
              {doc.pages.slice(0, 20).map((page, i) => {
                const posIdx = order.indexOf(i)
                const rotation = rotations[i] || 0
                return (
                  <div key={i} className="text-xs flex justify-between p-1">
                    <span className="text-muted-foreground">Page {posIdx >= 0 ? posIdx + 1 : i + 1}:</span>
                    <span className="font-medium">
                      {Math.round(page.width)} × {Math.round(page.height)}
                      {rotation !== 0 ? ` (${rotation}°)` : ""}
                    </span>
                  </div>
                )
              })}
              {doc.pages.length > 20 && (
                <p className="text-xs text-muted-foreground">...and {doc.pages.length - 20} more</p>
              )}
            </div>
          </div>
        </div>
      </ScrollArea>
    </div>
  )
}
