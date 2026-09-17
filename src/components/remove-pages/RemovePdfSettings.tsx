// ============================================================
// Remove Pages - Settings Component
// ============================================================

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Separator } from "@/components/ui/separator"
import { useRemovePagesStore } from "@/store/removePagesStore"

interface RemovePdfSettingsProps {
  isVisible: boolean
  onClose: () => void
}

export function RemovePdfSettings({ isVisible, onClose }: RemovePdfSettingsProps) {
  const settings = useRemovePagesStore((s) => s.settings)
  const updateSettings = useRemovePagesStore((s) => s.actions.updateSettings)
  const resetSettings = useRemovePagesStore((s) => s.actions.resetSettings)

  if (!isVisible) return null

  return (
    <div className="w-80 flex-shrink-0 border-l border-border bg-background flex flex-col h-full overflow-hidden">
      <div className="flex items-center justify-between p-3 border-b border-border">
        <h3 className="text-sm font-medium">Output Settings</h3>
        <div className="flex gap-1">
          <Button variant="ghost" size="sm" onClick={resetSettings}>
            ↺
          </Button>
          <Button variant="ghost" size="sm" onClick={onClose}>
            ✕
          </Button>
        </div>
      </div>

      <ScrollArea className="flex-1">
        <div className="p-3 space-y-4">
          {/* Output Format */}
          <div>
            <label className="text-xs font-medium text-muted-foreground mb-1 block">
              Output Format
            </label>
            <select
              value={settings.outputFormat}
              onChange={(e) => updateSettings({ outputFormat: e.target.value as any })}
              className="w-full h-8 rounded-md border border-border bg-background px-2 text-xs"
            >
              <option value="individual">Individual Files</option>
              <option value="zip">ZIP Archive</option>
            </select>
          </div>

          {/* Naming Pattern */}
          <div>
            <label className="text-xs font-medium text-muted-foreground mb-1 block">
              File Naming
            </label>
            <select
              value={settings.namingPattern}
              onChange={(e) => updateSettings({ namingPattern: e.target.value as any })}
              className="w-full h-8 rounded-md border border-border bg-background px-2 text-xs"
            >
              <option value="original">Original Name</option>
              <option value="sequential">Sequential</option>
              <option value="numbered">Numbered</option>
              <option value="custom">Custom</option>
            </select>
          </div>

          {settings.namingPattern === "custom" && (
            <>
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
              <div>
                <label className="text-xs font-medium text-muted-foreground mb-1 block">
                  Custom Suffix
                </label>
                <Input
                  value={settings.customSuffix}
                  onChange={(e) => updateSettings({ customSuffix: e.target.value })}
                  className="h-7 text-xs"
                  placeholder="e.g. _removed"
                />
              </div>
            </>
          )}

          <Separator />

          {/* Compression */}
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
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="lossless">Lossless</option>
            </select>
          </div>

          <Separator />

          {/* Metadata */}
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
            <label className="text-xs font-medium text-muted-foreground">Preserve Bookmarks</label>
            <input
              type="checkbox"
              checked={settings.preserveBookmarks}
              onChange={(e) => updateSettings({ preserveBookmarks: e.target.checked })}
              className="rounded"
            />
          </div>

          <Separator />

          {/* Blank Detection */}
          <div className="flex items-center justify-between">
            <label className="text-xs font-medium text-muted-foreground">Auto-detect Blanks</label>
            <input
              type="checkbox"
              checked={settings.autoDetectBlanks}
              onChange={(e) => updateSettings({ autoDetectBlanks: e.target.checked })}
              className="rounded"
            />
          </div>

          {settings.autoDetectBlanks && (
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">
                Blank Threshold: {settings.blankThreshold}%
              </label>
              <input
                type="range"
                min={1}
                max={50}
                value={settings.blankThreshold}
                onChange={(e) => updateSettings({ blankThreshold: parseInt(e.target.value, 10) })}
                className="w-full"
              />
            </div>
          )}
        </div>
      </ScrollArea>
    </div>
  )
}
