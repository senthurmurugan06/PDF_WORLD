// ============================================================
// Scan to PDF - Settings Component
// ============================================================

import { X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Separator } from "@/components/ui/separator"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { useScanPdf } from "@/hooks/useScanPdf"
import { useScanPdfStore } from "@/store/scanPdfStore"
import {
  PAGE_ORIENTATION_OPTIONS,
  COMPRESSION_OPTIONS,
  OUTPUT_QUALITY_OPTIONS,
} from "@/types/scanToPdf"
import type {
  PageSizeName,
  PageOrientation,
  CompressionLevel,
  OutputQuality,
} from "@/types/scanToPdf"

interface ScanPdfSettingsProps {
  isVisible: boolean
  onClose: () => void
}

export function ScanPdfSettings({ isVisible, onClose }: ScanPdfSettingsProps) {
  const { settings } = useScanPdf()
  const updateOutputSettings = useScanPdfStore(
    (s) => s.actions.updateOutputSettings
  )

  if (!isVisible) return null

  return (
    <div className="w-72 border-l border-border bg-background flex flex-col">
      {/* Header */}
      <div className="p-3 border-b border-border flex items-center justify-between">
        <h3 className="text-sm font-semibold">Output Settings</h3>
        <Button variant="ghost" size="icon" className="w-6 h-6" onClick={onClose}>
          <X className="w-4 h-4" />
        </Button>
      </div>

      <ScrollArea className="flex-1 p-3 space-y-4">
        {/* Page Size */}
        <div>
          <Label className="text-xs font-medium text-muted-foreground mb-2 block">
            Page Size
          </Label>
          <Select
            value={settings.output.pageSize}
            onValueChange={(v) =>
              updateOutputSettings({ pageSize: v as PageSizeName })
            }
          >
            <SelectTrigger className="h-9">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="auto">Auto (Fit to Image)</SelectItem>
              <SelectItem value="a4">A4</SelectItem>
              <SelectItem value="a3">A3</SelectItem>
              <SelectItem value="letter">Letter</SelectItem>
              <SelectItem value="legal">Legal</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Orientation */}
        <div>
          <Label className="text-xs font-medium text-muted-foreground mb-2 block">
            Orientation
          </Label>
          <Select
            value={settings.output.orientation}
            onValueChange={(v) =>
              updateOutputSettings({ orientation: v as PageOrientation })
            }
          >
            <SelectTrigger className="h-9">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PAGE_ORIENTATION_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <Separator />

        {/* Compression */}
        <div>
          <Label className="text-xs font-medium text-muted-foreground mb-2 block">
            Compression
          </Label>
          <Select
            value={settings.output.compression}
            onValueChange={(v) =>
              updateOutputSettings({ compression: v as CompressionLevel })
            }
          >
            <SelectTrigger className="h-9">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {COMPRESSION_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Quality */}
        <div>
          <Label className="text-xs font-medium text-muted-foreground mb-2 block">
            Output Quality
          </Label>
          <Select
            value={settings.output.quality}
            onValueChange={(v) =>
              updateOutputSettings({ quality: v as OutputQuality })
            }
          >
            <SelectTrigger className="h-9">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {OUTPUT_QUALITY_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <Separator />

        {/* Metadata */}
        <div className="space-y-3">
          <Label className="text-xs font-medium text-muted-foreground block">
            Metadata
          </Label>

          <div>
            <Label className="text-xs mb-1 block">Title</Label>
            <Input
              placeholder="Document title"
              value={settings.output.title}
              onChange={(e) => updateOutputSettings({ title: e.target.value })}
              className="h-8 text-xs"
            />
          </div>

          <div>
            <Label className="text-xs mb-1 block">Author</Label>
            <Input
              placeholder="Author name"
              value={settings.output.author}
              onChange={(e) => updateOutputSettings({ author: e.target.value })}
              className="h-8 text-xs"
            />
          </div>

          <div>
            <Label className="text-xs mb-1 block">Subject</Label>
            <Input
              placeholder="Document subject"
              value={settings.output.subject}
              onChange={(e) => updateOutputSettings({ subject: e.target.value })}
              className="h-8 text-xs"
            />
          </div>
        </div>

        <Separator />

        {/* PDF Options */}
        <div className="space-y-2">
          <Label className="text-xs font-medium text-muted-foreground block">
            PDF Options
          </Label>

          <div className="flex items-center justify-between">
            <span className="text-xs">Searchable PDF (Text Layer)</span>
            <Button
              variant={settings.output.addTextLayer ? "default" : "outline"}
              size="sm"
              onClick={() =>
                updateOutputSettings({
                  addTextLayer: !settings.output.addTextLayer,
                })
              }
            >
              {settings.output.addTextLayer ? "On" : "Off"}
            </Button>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-xs">PDF/A Compliance</span>
            <Button
              variant={settings.output.pdfA ? "default" : "outline"}
              size="sm"
              onClick={() =>
                updateOutputSettings({ pdfA: !settings.output.pdfA })
              }
            >
              {settings.output.pdfA ? "On" : "Off"}
            </Button>
          </div>
        </div>
      </ScrollArea>
    </div>
  )
}
