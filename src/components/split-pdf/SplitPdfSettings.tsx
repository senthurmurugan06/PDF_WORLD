// ============================================================
// Split PDF - Settings Component
// ============================================================

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Separator } from "@/components/ui/separator"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { useSplitPdfStore } from "@/store/splitPdfStore"
import type { SplitRange } from "@/types/splitPdf"

interface SplitPdfSettingsProps {
  isVisible: boolean
  onClose: () => void
}

export function SplitPdfSettings({ isVisible, onClose }: SplitPdfSettingsProps) {
  const settings = useSplitPdfStore((s) => s.settings)
  const updateSettings = useSplitPdfStore((s) => s.actions.updateSettings)
  const resetSettings = useSplitPdfStore((s) => s.actions.resetSettings)

  if (!isVisible) return null

  const addRange = () => {
    const newRange: SplitRange = { start: 1, end: 1, label: "" }
    updateSettings({ splitRanges: [...settings.splitRanges, newRange] })
  }

  const updateRange = (index: number, patch: Partial<SplitRange>) => {
    const updated = settings.splitRanges.map((r, i) =>
      i === index ? { ...r, ...patch } : r
    )
    updateSettings({ splitRanges: updated })
  }

  const removeRange = (index: number) => {
    updateSettings({ splitRanges: settings.splitRanges.filter((_, i) => i !== index) })
  }

  return (
    <div className="w-80 flex-shrink-0 border-l border-border bg-background flex flex-col h-full overflow-hidden">
      <div className="flex items-center justify-between p-3 border-b border-border">
        <h3 className="text-sm font-medium">Split Settings</h3>
        <div className="flex gap-1">
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="sm" onClick={resetSettings}>
                  ↺
                </Button>
              </TooltipTrigger>
              <TooltipContent>Reset to defaults</TooltipContent>
            </Tooltip>
          </TooltipProvider>
          <Button variant="ghost" size="sm" onClick={onClose}>
            ✕
          </Button>
        </div>
      </div>

      <ScrollArea className="flex-1">
        <div className="p-3 space-y-4">
          <div>
            <label className="text-xs font-medium text-muted-foreground mb-1 block">
              Split Mode
            </label>
            <select
              value={settings.splitMode}
              onChange={(e) => updateSettings({ splitMode: e.target.value as any })}
              className="w-full h-8 rounded-md border border-border bg-background px-2 text-xs"
            >
              <option value="custom">Custom Selection</option>
              <option value="everyNPages">Every N Pages</option>
              <option value="equalParts">Equal Parts</option>
              <option value="oddPages">Odd Pages Only</option>
              <option value="evenPages">Even Pages Only</option>
              <option value="firstPage">First Page Only</option>
              <option value="lastPage">Last Page Only</option>
              <option value="byRange">By Page Range</option>
              <option value="byGroups">By Groups</option>
            </select>
          </div>

          <Separator />

          {settings.splitMode === "everyNPages" && (
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">
                Pages per Split: {settings.everyNPages}
              </label>
              <input
                type="range"
                min={1}
                max={50}
                value={settings.everyNPages}
                onChange={(e) => updateSettings({ everyNPages: parseInt(e.target.value, 10) })}
                className="w-full"
              />
              <div className="flex justify-between text-xs text-muted-foreground mt-1">
                <span>1</span>
                <span>50</span>
              </div>
            </div>
          )}

          {settings.splitMode === "equalParts" && (
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">
                Number of Parts: {settings.equalParts}
              </label>
              <input
                type="range"
                min={2}
                max={20}
                value={settings.equalParts}
                onChange={(e) => updateSettings({ equalParts: parseInt(e.target.value, 10) })}
                className="w-full"
              />
              <div className="flex justify-between text-xs text-muted-foreground mt-1">
                <span>2</span>
                <span>20</span>
              </div>
            </div>
          )}

          {settings.splitMode === "byRange" && (
            <div className="space-y-2">
              <label className="text-xs font-medium text-muted-foreground mb-1 block">
                Page Ranges
              </label>
              {settings.splitRanges.map((range, index) => (
                <div key={index} className="flex items-center gap-2">
                  <Input
                    type="number"
                    min={1}
                    value={range.start}
                    onChange={(e) => updateRange(index, { start: parseInt(e.target.value, 10) || 1 })}
                    className="h-7 text-xs"
                    placeholder="Start"
                  />
                  <span className="text-xs">–</span>
                  <Input
                    type="number"
                    min={1}
                    value={range.end}
                    onChange={(e) => updateRange(index, { end: parseInt(e.target.value, 10) || 1 })}
                    className="h-7 text-xs"
                    placeholder="End"
                  />
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 w-7 p-0 text-destructive"
                    onClick={() => removeRange(index)}
                  >
                    ✕
                  </Button>
                </div>
              ))}
              <Button variant="outline" size="sm" onClick={addRange} className="w-full">
                ＋ Add Range
              </Button>
            </div>
          )}

          <Separator />

          <div>
            <label className="text-xs font-medium text-muted-foreground mb-1 block">
              Output Format
            </label>
            <select
              value={settings.outputFormat}
              onChange={(e) => updateSettings({ outputFormat: e.target.value as any })}
              className="w-full h-8 rounded-md border border-border bg-background px-2 text-xs"
            >
              <option value="zip">ZIP Archive (all splits)</option>
              <option value="individual">Individual Downloads</option>
            </select>
          </div>

          <div>
            <label className="text-xs font-medium text-muted-foreground mb-1 block">
              File Naming
            </label>
            <select
              value={settings.namingPattern}
              onChange={(e) => updateSettings({ namingPattern: e.target.value as any })}
              className="w-full h-8 rounded-md border border-border bg-background px-2 text-xs"
            >
              <option value="original">Original Filename</option>
              <option value="numbered">Numbered (1, 2, 3...)</option>
              <option value="custom">Custom Prefix</option>
            </select>
          </div>

          {settings.namingPattern === "custom" && (
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">
                Custom Prefix
              </label>
              <Input
                value={settings.customPrefix}
                onChange={(e) => updateSettings({ customPrefix: e.target.value })}
                className="h-7 text-xs"
                placeholder="e.g. document_"
              />
            </div>
          )}

          <Separator />

          <div className="flex items-center justify-between">
            <label className="text-xs font-medium text-muted-foreground">Preserve Bookmarks</label>
            <input
              type="checkbox"
              checked={settings.preserveBookmarks}
              onChange={(e) => updateSettings({ preserveBookmarks: e.target.checked })}
              className="rounded"
            />
          </div>

          <div className="flex items-center justify-between">
            <label className="text-xs font-medium text-muted-foreground">Preserve Metadata</label>
            <input
              type="checkbox"
              checked={settings.preserveMetadata}
              onChange={(e) => updateSettings({ preserveMetadata: e.target.checked })}
              className="rounded"
            />
          </div>

          <Separator />

          <div>
            <label className="text-xs font-medium text-muted-foreground mb-1 block">
              Compression
            </label>
            <select
              value={settings.compression}
              onChange={(e) => updateSettings({ compression: e.target.value as any })}
              className="w-full h-8 rounded-md border border-border bg-background px-2 text-xs"
            >
              <option value="none">None</option>
              <option value="lossless">Lossless</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>
          </div>
        </div>
      </ScrollArea>
    </div>
  )
}
