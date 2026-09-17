// ============================================================
// Word to PDF - Right Sidebar (Settings)
// ============================================================

import { useWordToPdfStore } from "@/store/wordToPdfStore"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

export default function WordRightSidebar() {
  const settings = useWordToPdfStore((s) => s.settings)
  const updateSettings = useWordToPdfStore((s) => s.actions.updateSettings)

  return (
    <div className="w-72 border-l bg-card p-4 overflow-y-auto">
      <h3 className="font-semibold text-sm mb-4">Conversion Settings</h3>

      <div className="space-y-5">
        {/* Page Size */}
        <div className="space-y-2">
          <Label className="text-xs">Page Size</Label>
          <Select
            value={settings.pageSize}
            onValueChange={(v) => updateSettings({ pageSize: v as "a4" | "letter" | "legal" })}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="a4">A4</SelectItem>
              <SelectItem value="letter">Letter</SelectItem>
              <SelectItem value="legal">Legal</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Margins */}
        <div className="space-y-2">
          <Label className="text-xs">Margins</Label>
          <Select
            value={settings.margins}
            onValueChange={(v) => updateSettings({ margins: v as "normal" | "narrow" | "wide" })}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="normal">Normal</SelectItem>
              <SelectItem value="narrow">Narrow</SelectItem>
              <SelectItem value="wide">Wide</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Toggles */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <Label className="text-xs">Fit Content</Label>
            <Switch
              checked={settings.fitContent}
              onCheckedChange={(checked) => updateSettings({ fitContent: checked })}
            />
          </div>
          <div className="flex items-center justify-between">
            <Label className="text-xs">Include Images</Label>
            <Switch
              checked={settings.includeImages}
              onCheckedChange={(checked) => updateSettings({ includeImages: checked })}
            />
          </div>
          <div className="flex items-center justify-between">
            <Label className="text-xs">Preserve Formatting</Label>
            <Switch
              checked={settings.preserveFormatting}
              onCheckedChange={(checked) => updateSettings({ preserveFormatting: checked })}
            />
          </div>
        </div>
      </div>
    </div>
  )
}
