// ============================================================
// HTML to PDF - Right Sidebar (Settings)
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
import { useHtmlToPdfStore } from "@/store/htmlToPdfStore"
import type { PageSizeKey, Orientation, MarginPresetKey, ScalingMode } from "@/types/html"
import { PAGE_SIZES, MARGIN_PRESETS, SCALING_OPTIONS } from "@/types/html"

export default function HtmlRightSidebar() {
  const settings = useHtmlToPdfStore((s) => s.settings)
  const updateSettings = useHtmlToPdfStore((s) => s.actions.updateSettings)
  const resetSettings = useHtmlToPdfStore((s) => s.actions.resetSettings)

  return (
    <div className="w-72 border-l border-border bg-card flex flex-col h-full overflow-y-auto">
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
          <Select value={settings.pageSize} onValueChange={(v) => updateSettings({ pageSize: v as PageSizeKey })}>
            <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              {Object.entries(PAGE_SIZES).map(([key, size]) => (
                <SelectItem key={key} value={key} className="text-xs">{size.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Orientation */}
        <div className="space-y-2">
          <Label className="text-xs font-medium">Orientation</Label>
          <Select value={settings.orientation} onValueChange={(v) => updateSettings({ orientation: v as Orientation })}>
            <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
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
            onValueChange={(v) => updateSettings({ margins: { ...settings.margins, preset: v as MarginPresetKey } })}
          >
            <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              {Object.entries(MARGIN_PRESETS).map(([key, preset]) => (
                <SelectItem key={key} value={key} className="text-xs">{preset.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          {settings.margins.preset === "custom" && (
            <div className="grid grid-cols-2 gap-2 mt-2">
              {(["customTop", "customRight", "customBottom", "customLeft"] as const).map((key) => (
                <div key={key} className="space-y-1">
                  <Label className="text-[10px] text-muted-foreground capitalize">{key.replace("custom", "")}</Label>
                  <Input
                    type="number"
                    className="h-7 text-xs"
                    value={settings.margins[key]}
                    onChange={(e) => updateSettings({ margins: { ...settings.margins, [key]: Number(e.target.value) || 0 } })}
                    min={0}
                    max={200}
                  />
                </div>
              ))}
            </div>
          )}
        </div>

        <Separator />

        {/* Scaling */}
        <div className="space-y-2">
          <Label className="text-xs font-medium">Scaling</Label>
          <Select value={settings.scaling} onValueChange={(v) => updateSettings({ scaling: v as ScalingMode })}>
            <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              {Object.entries(SCALING_OPTIONS).map(([key, label]) => (
                <SelectItem key={key} value={key} className="text-xs">{label}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          {settings.scaling === "customZoom" && (
            <div className="space-y-1 mt-2">
              <div className="flex items-center justify-between">
                <Label className="text-[10px] text-muted-foreground">Zoom %</Label>
                <span className="text-[10px] text-muted-foreground">{settings.customZoomPercent}%</span>
              </div>
              <Slider
                value={[settings.customZoomPercent]}
                onValueChange={([v]) => updateSettings({ customZoomPercent: v })}
                min={10}
                max={200}
                step={5}
              />
            </div>
          )}
        </div>

        <Separator />

        {/* Render Settings */}
        <div className="space-y-2">
          <Label className="text-xs font-medium">Render Options</Label>
          <div className="space-y-2">
            {[
              { key: "enableJavaScript" as const, label: "Enable JavaScript" },
              { key: "captureFullPage" as const, label: "Capture Full Page" },
              { key: "printBackgrounds" as const, label: "Print Backgrounds" },
              { key: "preserveHyperlinks" as const, label: "Preserve Hyperlinks" },
              { key: "embedFonts" as const, label: "Embed Fonts" },
            ].map(({ key, label }) => (
              <label key={key} className="flex items-center gap-2 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.renderSettings[key]}
                  onChange={(e) => updateSettings({ renderSettings: { ...settings.renderSettings, [key]: e.target.checked } })}
                  className="rounded border-gray-300"
                />
                <span>{label}</span>
              </label>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <Label className="text-xs font-medium">Wait Before Capture (ms)</Label>
          <Input
            type="number"
            className="h-7 text-xs"
            value={settings.renderSettings.waitBeforeCapture}
            onChange={(e) => updateSettings({ renderSettings: { ...settings.renderSettings, waitBeforeCapture: Number(e.target.value) || 0 } })}
            min={0}
            max={10000}
            step={100}
          />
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
                  onChange={(e) => updateSettings({ metadata: { ...settings.metadata, [key]: e.target.value } })}
                  placeholder={`Optional ${key}`}
                />
              </div>
            ))}
          </div>
        </div>

        <div className="bg-muted/50 rounded p-2 flex gap-2 text-xs text-muted-foreground">
          <Info className="h-4 w-4 shrink-0 mt-0.5" />
          <p>HTML is rendered to canvas via html2canvas, then embedded as images in the PDF. For best results, use simple layouts.</p>
        </div>
      </div>
    </div>
  )
}
