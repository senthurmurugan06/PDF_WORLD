// ============================================================
// Compare PDF - Settings Dialog Component
// ============================================================

import { useCallback } from "react"
import { useShallow } from "zustand/react/shallow"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { useComparePdfStore } from "@/store/comparePdfStore"

interface SettingsDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function SettingsDialog({ open, onOpenChange }: SettingsDialogProps) {
  const { settings, exportSettings, actions } = useComparePdfStore(useShallow((s) => ({
    settings: s.settings,
    exportSettings: s.exportSettings,
    actions: s.actions,
  })))

  const handleSettingChange = useCallback(
    (key: keyof typeof settings, value: boolean | number | string) => {
      actions.setSettings({ [key]: value })
    },
    [actions]
  )

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Comparison Settings</DialogTitle>
        </DialogHeader>
        <div className="space-y-6">
          <div className="space-y-3">
            <h3 className="text-sm font-medium">Text Comparison</h3>
            <div className="space-y-2">
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={settings.ignoreWhitespace}
                  onChange={(e) => handleSettingChange("ignoreWhitespace", e.target.checked)}
                  className="rounded"
                />
                Ignore whitespace differences
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={settings.ignoreCase}
                  onChange={(e) => handleSettingChange("ignoreCase", e.target.checked)}
                  className="rounded"
                />
                Ignore case differences
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={settings.ignorePunctuation}
                  onChange={(e) => handleSettingChange("ignorePunctuation", e.target.checked)}
                  className="rounded"
                />
                Ignore punctuation
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={settings.ignoreNumbers}
                  onChange={(e) => handleSettingChange("ignoreNumbers", e.target.checked)}
                  className="rounded"
                />
                Ignore numbers
              </label>
            </div>
          </div>

          <div className="space-y-3">
            <h3 className="text-sm font-medium">Sensitivity</h3>
            <div className="space-y-2">
              <div>
                <Label className="text-xs">Text: {Math.round(settings.textSensitivity * 100)}%</Label>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.1"
                  value={settings.textSensitivity}
                  onChange={(e) => handleSettingChange("textSensitivity", parseFloat(e.target.value))}
                  className="w-full"
                />
              </div>
              <div>
                <Label className="text-xs">Image: {Math.round(settings.imageSensitivity * 100)}%</Label>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.1"
                  value={settings.imageSensitivity}
                  onChange={(e) => handleSettingChange("imageSensitivity", parseFloat(e.target.value))}
                  className="w-full"
                />
              </div>
              <div>
                <Label className="text-xs">Layout: {Math.round(settings.layoutSensitivity * 100)}%</Label>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.1"
                  value={settings.layoutSensitivity}
                  onChange={(e) => handleSettingChange("layoutSensitivity", parseFloat(e.target.value))}
                  className="w-full"
                />
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <h3 className="text-sm font-medium">Export Format</h3>
            <div className="grid grid-cols-2 gap-2">
              {(["pdf", "html", "markdown", "json"] as const).map((fmt) => (
                <Button
                  key={fmt}
                  variant={exportSettings.format === fmt ? "default" : "outline"}
                  size="sm"
                  onClick={() => actions.setExportSettings({ format: fmt })}
                >
                  {fmt.toUpperCase()}
                </Button>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            <h3 className="text-sm font-medium">Report Options</h3>
            <div className="space-y-2">
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={exportSettings.includeSummary}
                  onChange={(e) => actions.setExportSettings({ includeSummary: e.target.checked })}
                  className="rounded"
                />
                Include summary
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={exportSettings.includeDetails}
                  onChange={(e) => actions.setExportSettings({ includeDetails: e.target.checked })}
                  className="rounded"
                />
                Include detailed differences
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={exportSettings.includeScreenshots}
                  onChange={(e) => actions.setExportSettings({ includeScreenshots: e.target.checked })}
                  className="rounded"
                />
                Include screenshots
              </label>
            </div>
          </div>
        </div>

        <div className="flex justify-end pt-4 border-t border-border">
          <Button onClick={() => onOpenChange(false)}>Done</Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
