// ============================================================
// Unlock PDF - Settings Component
// ============================================================

import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Separator } from "@/components/ui/separator"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { X } from "lucide-react"
import type { ExportSettings } from "@/types/unlockPdf"

interface UnlockPdfSettingsProps {
  isVisible: boolean
  onClose: () => void
  settings: ExportSettings
  onUpdateSettings: (settings: Partial<ExportSettings>) => void
}

export function UnlockPdfSettings({
  isVisible,
  onClose,
  settings,
  onUpdateSettings,
}: UnlockPdfSettingsProps) {
  if (!isVisible) return null

  return (
    <div className="flex h-full w-80 flex-col border-l border-border bg-background">
      <div className="flex items-center justify-between border-b border-border px-4 py-3">
        <h3 className="text-sm font-semibold">Export Settings</h3>
        <Button
          variant="ghost"
          size="icon"
          className="h-6 w-6"
          onClick={onClose}
        >
          <X className="h-3 w-3" />
        </Button>
      </div>

      <ScrollArea className="flex-1">
        <div className="space-y-6 p-4">
          <div className="space-y-3">
            <Label className="text-xs font-semibold uppercase text-muted-foreground">
              Output Format
            </Label>
            <Select
              value={settings.format}
              onValueChange={(v) =>
                onUpdateSettings({ format: v as ExportSettings["format"] })
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="pdf">Standard PDF</SelectItem>
                <SelectItem value="pdfa">PDF/A</SelectItem>
                <SelectItem value="zip">ZIP Archive</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <Separator />

          <div className="space-y-3">
            <Label className="text-xs font-semibold uppercase text-muted-foreground">
              File Naming
            </Label>
            <div className="space-y-2">
              <div>
                <Label className="text-xs">Custom Name</Label>
                <Input
                  value={settings.customName}
                  onChange={(e) =>
                    onUpdateSettings({ customName: e.target.value })
                  }
                  placeholder="Leave empty for original name"
                  className="mt-1"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Label className="text-xs">Prefix</Label>
                  <Input
                    value={settings.prefix}
                    onChange={(e) =>
                      onUpdateSettings({ prefix: e.target.value })
                    }
                    placeholder="e.g. unlocked_"
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label className="text-xs">Suffix</Label>
                  <Input
                    value={settings.suffix}
                    onChange={(e) =>
                      onUpdateSettings({ suffix: e.target.value })
                    }
                    placeholder="e.g. _unlocked"
                    className="mt-1"
                  />
                </div>
              </div>
              <div className="flex items-center justify-between">
                <Label className="text-xs">Sequential Naming</Label>
                <Switch
                  checked={settings.sequentialNaming}
                  onCheckedChange={(checked: boolean) =>
                    onUpdateSettings({ sequentialNaming: checked })
                  }
                />
              </div>
              {settings.sequentialNaming && (
                <div>
                  <Label className="text-xs">Start Index</Label>
                  <Input
                    type="number"
                    min={1}
                    value={settings.startIndex}
                    onChange={(e) =>
                      onUpdateSettings({
                        startIndex: parseInt(e.target.value) || 1,
                      })
                    }
                    className="mt-1"
                  />
                </div>
              )}
            </div>
          </div>

          <Separator />

          <div className="space-y-3">
            <Label className="text-xs font-semibold uppercase text-muted-foreground">
              Preservation
            </Label>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label className="text-xs">Preserve Metadata</Label>
                <Switch
                  checked={settings.preserveMetadata}
                  onCheckedChange={(checked: boolean) =>
                    onUpdateSettings({ preserveMetadata: checked })
                  }
                />
              </div>
              <div className="flex items-center justify-between">
                <Label className="text-xs">Preserve Bookmarks</Label>
                <Switch
                  checked={settings.preserveBookmarks}
                  onCheckedChange={(checked: boolean) =>
                    onUpdateSettings({ preserveBookmarks: checked })
                  }
                />
              </div>
              <div className="flex items-center justify-between">
                <Label className="text-xs">Preserve Signatures</Label>
                <Switch
                  checked={settings.preserveSignatures}
                  onCheckedChange={(checked: boolean) =>
                    onUpdateSettings({ preserveSignatures: checked })
                  }
                />
              </div>
            </div>
          </div>
        </div>
      </ScrollArea>
    </div>
  )
}
