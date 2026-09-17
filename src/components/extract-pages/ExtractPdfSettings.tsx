// ============================================================
// Extract Pages - Settings Component
// ============================================================

import { useCallback } from "react"
import { Button } from "@/components/ui/button"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Separator } from "@/components/ui/separator"
import { useExtractPagesStore } from "@/store/extractPagesStore"

interface ExtractPdfSettingsProps {
  isVisible: boolean
  onClose: () => void
}

export function ExtractPdfSettings({ isVisible, onClose }: ExtractPdfSettingsProps) {
  const settings = useExtractPagesStore((s) => s.settings)
  const updateSettings = useExtractPagesStore((s) => s.actions.updateSettings)

  const handleOutputModeChange = useCallback(
    (mode: typeof settings.outputMode) => {
      updateSettings({ outputMode: mode })
    },
    [updateSettings]
  )

  const handleDownloadFormatChange = useCallback(
    (format: typeof settings.downloadFormat) => {
      updateSettings({ downloadFormat: format })
    },
    [updateSettings]
  )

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
        <h3 className="text-sm font-medium">Extraction Settings</h3>
        <Button variant="ghost" size="sm" onClick={onClose}>
          ✕
        </Button>
      </div>

      <ScrollArea className="flex-1">
        <div className="p-4 space-y-6">
          {/* Output Mode */}
          <div className="space-y-3">
            <h4 className="text-xs font-medium text-muted-foreground">Output Mode</h4>
            <div className="space-y-2">
              {[
                { value: "single" as const, label: "Single PDF", desc: "All extracted pages in one file" },
                { value: "separatePerPage" as const, label: "Separate per Page", desc: "One file per page" },
                { value: "separatePerGroup" as const, label: "Separate per Group", desc: "One file per group" },
                { value: "separatePerRange" as const, label: "Separate per Range", desc: "One file per range" },
              ].map((option) => (
                <button
                  key={option.value}
                  className={`w-full text-left p-2 rounded-md border transition-colors ${
                    settings.outputMode === option.value
                      ? "border-primary bg-primary/5"
                      : "border-border hover:border-primary/50"
                  }`}
                  onClick={() => handleOutputModeChange(option.value)}
                >
                  <p className="text-sm font-medium">{option.label}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">{option.desc}</p>
                </button>
              ))}
            </div>
          </div>

          <Separator />

          {/* Download Format */}
          <div className="space-y-3">
            <h4 className="text-xs font-medium text-muted-foreground">Download Format</h4>
            <div className="flex gap-2">
              {[
                { value: "pdf" as const, label: "PDF" },
                { value: "zip" as const, label: "ZIP" },
              ].map((option) => (
                <button
                  key={option.value}
                  className={`flex-1 p-2 rounded-md border text-sm font-medium transition-colors ${
                    settings.downloadFormat === option.value
                      ? "border-primary bg-primary/5"
                      : "border-border hover:border-primary/50"
                  }`}
                  onClick={() => handleDownloadFormatChange(option.value)}
                >
                  {option.label}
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
              Files will be named: {settings.customPrefix || "extracted"}_1.pdf, {settings.customPrefix || "extracted"}_2.pdf, etc.
            </p>
          </div>

          <Separator />

          {/* Preview */}
          <div className="space-y-2">
            <h4 className="text-xs font-medium text-muted-foreground">Preview</h4>
            <div className="p-3 bg-muted/30 rounded-md text-xs text-muted-foreground space-y-1">
              <p>Mode: <span className="text-foreground font-medium">{settings.outputMode}</span></p>
              <p>Format: <span className="text-foreground font-medium">{settings.downloadFormat.toUpperCase()}</span></p>
              <p>Prefix: <span className="text-foreground font-medium">{settings.customPrefix || "extracted"}</span></p>
            </div>
          </div>
        </div>
      </ScrollArea>
    </div>
  )
}
