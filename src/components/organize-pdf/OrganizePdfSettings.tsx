// ============================================================
// Organize PDF - Settings Panel Component
// ============================================================

import { useCallback } from "react"
import { Button } from "@/components/ui/button"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Separator } from "@/components/ui/separator"
import { useOrganizePdfStore } from "@/store/organizePdfStore"

interface OrganizePdfSettingsProps {
  isVisible: boolean
  onClose: () => void
}

export function OrganizePdfSettings({ isVisible, onClose }: OrganizePdfSettingsProps) {
  const settings = useOrganizePdfStore((s) => s.settings)
  const updateSettings = useOrganizePdfStore((s) => s.actions.updateSettings)

  const handleNamingChange = useCallback(
    (prefix: string) => {
      updateSettings({ customPrefix: prefix })
    },
    [updateSettings]
  )

  if (!isVisible) return null

  return (
    <div className="w-80 flex-shrink-0 border-l border-border bg-background flex flex-col h-full overflow-hidden">
      <div className="flex items-center justify-between p-3 border-b border-border">
        <h3 className="text-sm font-medium">Output Settings</h3>
        <Button variant="ghost" size="sm" onClick={onClose}>
          ✕
        </Button>
      </div>

      <ScrollArea className="flex-1">
        <div className="p-4 space-y-6">
          {/* Output Format */}
          <div className="space-y-3">
            <h4 className="text-xs font-medium text-muted-foreground">Output Format</h4>
            <div className="flex gap-2">
              {[
                { value: "individual" as const, label: "PDF" },
                { value: "zip" as const, label: "ZIP" },
              ].map((option) => (
                <button
                  key={option.value}
                  className={`flex-1 p-2 rounded-md border text-sm font-medium transition-colors ${
                    settings.outputFormat === option.value
                      ? "border-primary bg-primary/5"
                      : "border-border hover:border-primary/50"
                  }`}
                  onClick={() => updateSettings({ outputFormat: option.value })}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          <Separator />

          {/* Compression */}
          <div className="space-y-3">
            <h4 className="text-xs font-medium text-muted-foreground">Compression</h4>
            <div className="space-y-2">
              {[
                { value: "none" as const, label: "No Compression", desc: "Keep original quality" },
                { value: "medium" as const, label: "Medium", desc: "Balanced quality and size" },
                { value: "high" as const, label: "High", desc: "Smaller file, reduced quality" },
                { value: "lossless" as const, label: "Lossless", desc: "Compress without quality loss" },
              ].map((option) => (
                <button
                  key={option.value}
                  className={`w-full text-left p-2 rounded-md border transition-colors ${
                    settings.compression === option.value
                      ? "border-primary bg-primary/5"
                      : "border-border hover:border-primary/50"
                  }`}
                  onClick={() => updateSettings({ compression: option.value })}
                >
                  <p className="text-sm font-medium">{option.label}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">{option.desc}</p>
                </button>
              ))}
            </div>
          </div>

          <Separator />

          {/* File Naming */}
          <div className="space-y-3">
            <h4 className="text-xs font-medium text-muted-foreground">File Naming</h4>
            <input
              type="text"
              value={settings.customPrefix}
              onChange={(e) => handleNamingChange(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-border rounded-md bg-background"
              placeholder="File name prefix"
            />
            <p className="text-xs text-muted-foreground">
              Output: {settings.customPrefix || "original"}_organized.pdf
            </p>
          </div>

          <Separator />

          {/* Metadata */}
          <div className="space-y-3">
            <h4 className="text-xs font-medium text-muted-foreground">Metadata</h4>
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={settings.preserveMetadata}
                onChange={(e) => updateSettings({ preserveMetadata: e.target.checked })}
                className="rounded border-border"
              />
              Preserve metadata
            </label>
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={settings.preserveBookmarks}
                onChange={(e) => updateSettings({ preserveBookmarks: e.target.checked })}
                className="rounded border-border"
              />
              Preserve bookmarks
            </label>
          </div>

          <Separator />

          {/* Security */}
          <div className="space-y-3">
            <h4 className="text-xs font-medium text-muted-foreground">Security</h4>
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={settings.preservePassword}
                onChange={(e) => updateSettings({ preservePassword: e.target.checked })}
                className="rounded border-border"
              />
              Preserve password protection
            </label>
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={settings.removePassword}
                onChange={(e) => updateSettings({ removePassword: e.target.checked })}
                className="rounded border-border"
              />
              Remove password
            </label>
          </div>

          <Separator />

          {/* Preview */}
          <div className="space-y-2">
            <h4 className="text-xs font-medium text-muted-foreground">Preview</h4>
            <div className="p-3 bg-muted/30 rounded-md text-xs text-muted-foreground space-y-1">
              <p>Format: <span className="text-foreground font-medium">{settings.outputFormat === "zip" ? "ZIP" : "PDF"}</span></p>
              <p>Compression: <span className="text-foreground font-medium">{settings.compression}</span></p>
              <p>Metadata: <span className="text-foreground font-medium">{settings.preserveMetadata ? "Preserved" : "Removed"}</span></p>
            </div>
          </div>
        </div>
      </ScrollArea>
    </div>
  )
}
