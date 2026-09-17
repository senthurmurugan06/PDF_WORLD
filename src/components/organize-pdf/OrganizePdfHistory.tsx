// ============================================================
// Organize PDF - History Panel Component
// ============================================================

import { Button } from "@/components/ui/button"
import { ScrollArea } from "@/components/ui/scroll-area"
import { useOrganizePdfStore } from "@/store/organizePdfStore"

interface OrganizePdfHistoryProps {
  isVisible: boolean
  onClose: () => void
}

export function OrganizePdfHistory({ isVisible, onClose }: OrganizePdfHistoryProps) {
  const history = useOrganizePdfStore((s) => s.history)
  const historyIndex = useOrganizePdfStore((s) => s.historyIndex)

  if (!isVisible) return null

  const actionIcons: Record<string, string> = {
    delete: "✕",
    insert: "＋",
    move: "↕",
    rotate: "↻",
    duplicate: "⧉",
    replace: "⇄",
    merge: "⤯",
    split: "⌗",
    restore: "↩",
    reorder: "⇅",
  }

  return (
    <div className="w-72 flex-shrink-0 border-l border-border bg-background flex flex-col h-full overflow-hidden">
      <div className="flex items-center justify-between p-3 border-b border-border">
        <h3 className="text-sm font-medium">History</h3>
        <Button variant="ghost" size="sm" onClick={onClose}>
          ✕
        </Button>
      </div>

      <ScrollArea className="flex-1">
        <div className="p-2">
          {history.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <p className="text-sm">No history yet</p>
              <p className="text-xs mt-1">Actions will appear here</p>
            </div>
          ) : (
            <div className="space-y-1">
              {history.map((entry, index) => (
                <div
                  key={entry.id}
                  className={`flex items-start gap-2 p-2 rounded-md text-xs transition-colors ${
                    index <= historyIndex
                      ? "bg-primary/5 border border-primary/20"
                      : "bg-muted/30 opacity-50"
                  }`}
                >
                  <span className="text-base mt-0.5">
                    {actionIcons[entry.type] || "•"}
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium truncate">{entry.description}</p>
                    <p className="text-muted-foreground mt-0.5">
                      {new Date(entry.timestamp).toLocaleTimeString()}
                    </p>
                  </div>
                  {index <= historyIndex && (
                    <span className="text-primary text-xs">●</span>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </ScrollArea>
    </div>
  )
}
