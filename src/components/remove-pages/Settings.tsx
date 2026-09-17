// ============================================================
// Remove Pages - Right Settings Panel Component
// ============================================================

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Separator } from "@/components/ui/separator"
import { useRemovePagesStore } from "@/store/removePagesStore"

interface RemovePagesSettingsProps {
  isVisible: boolean
  onClose: () => void
}

export function RemovePagesSettings({ isVisible, onClose }: RemovePagesSettingsProps) {
  const documents = useRemovePagesStore((s) => s.documents)
  const activeDocumentId = useRemovePagesStore((s) => s.activeDocumentId)
  const settings = useRemovePagesStore((s) => s.settings)
  const updateSettings = useRemovePagesStore((s) => s.actions.updateSettings)
  const removePages = useRemovePagesStore((s) => s.actions.selectPages)

  const document = documents.find((d) => d.id === activeDocumentId) || null

  const [rangeInput, setRangeInput] = useState("")
  const [rangeError, setRangeError] = useState<string | null>(null)

  const handleApplyRange = () => {
    if (!document || !activeDocumentId) return
    const parts = rangeInput.split(",").map((s: string) => s.trim())
    const indicesToRemove: number[] = []

    for (const part of parts) {
      if (part.includes("-")) {
        const [startStr, endStr] = part.split("-").map((s: string) => s.trim())
        const start = parseInt(startStr, 10) - 1
        const end = parseInt(endStr, 10) - 1
        for (let i = start; i <= end; i++) {
          if (i >= 0 && i < document.pageCount) indicesToRemove.push(i)
        }
      } else {
        const num = parseInt(part, 10) - 1
        if (num >= 0 && num < document.pageCount) indicesToRemove.push(num)
      }
    }

    removePages(activeDocumentId, [...new Set(indicesToRemove)])
    setRangeError(null)
    setRangeInput("")
  }

  if (!isVisible) return null

  return (
    <div className="w-80 flex-shrink-0 border-l border-border bg-background flex flex-col h-full overflow-hidden">
      <div className="flex items-center justify-between p-3 border-b border-border">
        <h3 className="text-sm font-medium">Settings</h3>
        <Button variant="ghost" size="sm" onClick={onClose}>✕</Button>
      </div>

      <ScrollArea className="flex-1">
        <div className="p-3 space-y-4">
          {/* Selection Settings */}
          <div>
            <label className="text-xs font-medium text-muted-foreground mb-2 block">
              Remove by Page Range
            </label>
            <div className="flex gap-2">
              <Input
                value={rangeInput}
                onChange={(e) => setRangeInput(e.target.value)}
                className="h-8 text-xs"
                placeholder="e.g. 1-5, 8, 10-12"
              />
              <Button
                variant="destructive"
                size="sm"
                className="h-8"
                onClick={handleApplyRange}
                disabled={!rangeInput.trim()}
              >
                Remove
              </Button>
            </div>
            {rangeError && (
              <p className="text-xs text-red-500 mt-1">{rangeError}</p>
            )}
            <p className="text-[10px] text-muted-foreground mt-1">
              Enter page numbers separated by commas. Use dashes for ranges.
            </p>
          </div>

          <Separator />

          {/* Quick Selection */}
          <div>
            <label className="text-xs font-medium text-muted-foreground mb-2 block">
              Quick Remove
            </label>
            <div className="grid grid-cols-2 gap-2">
              <Button
                variant="outline"
                size="sm"
                className="h-8 text-xs"
                onClick={() => {
                  if (document && activeDocumentId) {
                    const indices = Array.from({ length: document.pageCount }, (_, i) => i).filter((i) => (i + 1) % 2 === 1)
                    removePages(activeDocumentId, indices)
                  }
                }}
              >
                Remove Odd
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="h-8 text-xs"
                onClick={() => {
                  if (document && activeDocumentId) {
                    const indices = Array.from({ length: document.pageCount }, (_, i) => i).filter((i) => (i + 1) % 2 === 0)
                    removePages(activeDocumentId, indices)
                  }
                }}
              >
                Remove Even
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="h-8 text-xs"
                onClick={() => {
                  if (document && activeDocumentId && document.pageCount > 0) {
                    removePages(activeDocumentId, [0])
                  }
                }}
              >
                Remove First
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="h-8 text-xs"
                onClick={() => {
                  if (document && activeDocumentId && document.pageCount > 0) {
                    removePages(activeDocumentId, [document.pageCount - 1])
                  }
                }}
              >
                Remove Last
              </Button>
            </div>
          </div>

          <Separator />

          {/* Output Settings */}
          <div>
            <label className="text-xs font-medium text-muted-foreground mb-2 block">
              Output Format
            </label>
            <select
              value={settings.outputFormat}
              onChange={(e) => updateSettings({ outputFormat: e.target.value as "individual" | "zip" })}
              className="w-full h-8 rounded-md border border-border bg-background px-2 text-xs"
            >
              <option value="individual">Individual PDF</option>
              <option value="zip">ZIP Archive</option>
            </select>
          </div>

          <Separator />

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-muted-foreground">Preserve Metadata</label>
              <input
                type="checkbox"
                checked={settings.preserveMetadata}
                onChange={(e) => updateSettings({ preserveMetadata: e.target.checked })}
                className="rounded"
              />
            </div>
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-muted-foreground">Remove Password</label>
              <input
                type="checkbox"
                checked={settings.removePassword}
                onChange={(e) => updateSettings({ removePassword: e.target.checked })}
                className="rounded"
              />
            </div>
          </div>
        </div>
      </ScrollArea>
    </div>
  )
}
