// ============================================================
// PPT to PDF - Right Sidebar (Settings)
// ============================================================


import { RotateCcw, Info } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Input } from "@/components/ui/input"
import { Separator } from "@/components/ui/separator"
import { Slider } from "@/components/ui/slider"
import { usePptToPdfStore } from "@/store/pptToPdfStore"
import type {
  PageSizeKey,
  Orientation,
  MarginPresetKey,
  ScalingMode,
  QualityPreset,
} from "@/types/ppt"
import { PAGE_SIZES, MARGIN_PRESETS, SCALING_OPTIONS } from "@/types/ppt"

export default function PptRightSidebar() {
  const settings = usePptToPdfStore((s) => s.settings)
  const updateSettings = usePptToPdfStore((s) => s.actions.updateSettings)
  const resetSettings = usePptToPdfStore((s) => s.actions.resetSettings)

  return (
    <div className="w-72 border-l border-border bg-card flex flex-col h-full overflow-y-auto">
      {/* Header */}
      <div className="p-3 border-b border-border flex items-center justify-between">
        <h3 className="text-sm font-medium">Settings</h3>
        <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={resetSettings}>
          <RotateCcw className="h-3.5 w-3.5 mr-1" />
          Reset
        </Button>
      </div>

      <div className="p-3 space-y-5">
        {/* Page Size */}
        <div className="space-y-2">
          <Label className="text-xs font-medium">Page Size</Label>
          <Select
            value={settings.pageSize}
            onValueChange={(v) => updateSettings({ pageSize: v as PageSizeKey })}
          >
            <SelectTrigger className="h-8 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(PAGE_SIZES).map(([key, size]) => (
                <SelectItem key={key} value={key} className="text-xs">
                  {size.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Orientation */}
        <div className="space-y-2">
          <Label className="text-xs font-medium">Orientation</Label>
          <Select
            value={settings.orientation}
            onValueChange={(v) => updateSettings({ orientation: v as Orientation })}
          >
            <SelectTrigger className="h-8 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="auto" className="text-xs">Auto (Match Slide)</SelectItem>
              <SelectItem value="portrait" className="text-xs">Portrait</SelectItem>
              <SelectItem value="landscape" className="text-xs">Landscape</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <Separator />

        {/* Margins */}
        <div className="space-y-2">
          <Label className="text-xs font-medium">Margins</Label>
          <Select
            value={settings.margins.preset}
            onValueChange={(v) =>
              updateSettings({
                margins: {
                  ...settings.margins,
                  preset: v as MarginPresetKey,
                },
              })
            }
          >
            <SelectTrigger className="h-8 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(MARGIN_PRESETS).map(([key, preset]) => (
                <SelectItem key={key} value={key} className="text-xs">
                  {preset.label}
                  {key !== "custom" && key !== "none" && ` (${preset.value}pt)`}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {settings.margins.preset === "custom" && (
            <div className="grid grid-cols-2 gap-2 mt-2">
              {(["customTop", "customRight", "customBottom", "customLeft"] as const).map(
                (key) => (
                  <div key={key} className="space-y-1">
                    <Label className="text-[10px] text-muted-foreground capitalize">
                      {key.replace("custom", "")}
                    </Label>
                    <Input
                      type="number"
                      className="h-7 text-xs"
                      value={settings.margins[key]}
                      onChange={(e) =>
                        updateSettings({
                          margins: {
                            ...settings.margins,
                            [key]: Number(e.target.value) || 0,
                          },
                        })
                      }
                      min={0}
                      max={200}
                    />
                  </div>
                )
              )}
            </div>
          )}
        </div>

        <Separator />

        {/* Scaling */}
        <div className="space-y-2">
          <Label className="text-xs font-medium">Scaling</Label>
          <Select
            value={settings.scaling}
            onValueChange={(v) => updateSettings({ scaling: v as ScalingMode })}
          >
            <SelectTrigger className="h-8 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(SCALING_OPTIONS).map(([key, label]) => (
                <SelectItem key={key} value={key} className="text-xs">
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <Separator />

        {/* Quality */}
        <div className="space-y-2">
          <Label className="text-xs font-medium">Quality Preset</Label>
          <Select
            value={settings.quality.preset}
            onValueChange={(v) =>
              updateSettings({
                quality: { ...settings.quality, preset: v as QualityPreset },
              })
            }
          >
            <SelectTrigger className="h-8 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="original" className="text-xs">Original Quality</SelectItem>
              <SelectItem value="high" className="text-xs">High Quality</SelectItem>
              <SelectItem value="medium" className="text-xs">Medium Quality</SelectItem>
              <SelectItem value="low" className="text-xs">Low Quality (Smaller File)</SelectItem>
            </SelectContent>
          </Select>

          <div className="space-y-1 mt-2">
            <div className="flex items-center justify-between">
              <Label className="text-[10px] text-muted-foreground">Image Compression</Label>
              <span className="text-[10px] text-muted-foreground">
                {settings.quality.imageCompression}%
              </span>
            </div>
            <Slider
              value={[settings.quality.imageCompression]}
              onValueChange={([v]) =>
                updateSettings({
                  quality: { ...settings.quality, imageCompression: v },
                })
              }
              min={10}
              max={100}
              step={5}
            />
          </div>
        </div>

        <Separator />

        {/* Output Mode */}
        <div className="space-y-2">
          <Label className="text-xs font-medium">Output</Label>
          <Select
            value={settings.outputMode}
            onValueChange={(v) =>
              updateSettings({ outputMode: v as "singlePdf" | "separatePdfs" | "zipDownload" })
            }
          >
            <SelectTrigger className="h-8 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="singlePdf" className="text-xs">Single PDF (Merged)</SelectItem>
              <SelectItem value="separatePdfs" className="text-xs">Separate PDFs</SelectItem>
              <SelectItem value="zipDownload" className="text-xs">Download as ZIP</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <Separator />

        {/* Metadata */}
        <div className="space-y-2">
          <Label className="text-xs font-medium">PDF Metadata</Label>
          <div className="space-y-2">
            {(["title", "author", "subject", "keywords"] as const).map((key) => (
              <div key={key} className="space-y-1">
                <Label className="text-[10px] text-muted-foreground capitalize">{key}</Label>
                <Input
                  className="h-7 text-xs"
                  value={settings.metadata[key]}
                  onChange={(e) =>
                    updateSettings({
                      metadata: { ...settings.metadata, [key]: e.target.value },
                    })
                  }
                  placeholder={`Optional ${key}`}
                />
              </div>
            ))}
          </div>
        </div>

        {/* Info */}
        <div className="bg-muted/50 rounded p-2 flex gap-2 text-xs text-muted-foreground">
          <Info className="h-4 w-4 shrink-0 mt-0.5" />
          <p>
            PPTX files are converted client-side. Slide images are extracted and placed into PDF pages.
            For best results, use PPTX format.
          </p>
        </div>
      </div>
    </div>
  )
}
