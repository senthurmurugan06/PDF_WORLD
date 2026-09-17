// ============================================================
// PDF to Image - Right Sidebar (Settings)
// ============================================================


import { RotateCcw, Info } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Input } from "@/components/ui/input"
import { Separator } from "@/components/ui/separator"
import { Slider } from "@/components/ui/slider"
import { usePdfToImageStore } from "@/store/pdfToImageStore"
import type { ImageFormat, QualityPreset, ResolutionPreset, PageSelectionMode, NamingPattern } from "@/types/pdfToImage"
import { IMAGE_FORMAT_OPTIONS, QUALITY_PRESETS, RESOLUTION_PRESETS } from "@/types/pdfToImage"

export default function PdfToImageSettings() {
  const settings = usePdfToImageStore((s) => s.settings)
  const updateSettings = usePdfToImageStore((s) => s.actions.updateSettings)
  const resetSettings = usePdfToImageStore((s) => s.actions.resetSettings)

  return (
    <div className="w-72 border-l border-border bg-card flex flex-col h-full overflow-y-auto">
      <div className="p-3 border-b border-border flex items-center justify-between">
        <h3 className="text-sm font-medium">Settings</h3>
        <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={resetSettings}>
          <RotateCcw className="h-3.5 w-3.5 mr-1" /> Reset
        </Button>
      </div>

      <div className="p-3 space-y-5">
        {/* Output Format */}
        <div className="space-y-2">
          <Label className="text-xs font-medium">Output Format</Label>
          <Select value={settings.format} onValueChange={(v) => updateSettings({ format: v as ImageFormat })}>
            <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              {IMAGE_FORMAT_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value} className="text-xs">{opt.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Quality */}
        <div className="space-y-2">
          <Label className="text-xs font-medium">Quality</Label>
          <Select value={settings.qualityPreset} onValueChange={(v) => updateSettings({ qualityPreset: v as QualityPreset })}>
            <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              {QUALITY_PRESETS.map((p) => (
                <SelectItem key={p.value} value={p.value} className="text-xs">{p.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          {settings.qualityPreset === "custom" && (
            <div className="space-y-1 mt-2">
              <div className="flex items-center justify-between">
                <Label className="text-[10px] text-muted-foreground">Quality</Label>
                <span className="text-[10px] text-muted-foreground">{settings.customQuality}%</span>
              </div>
              <Slider value={[settings.customQuality]} onValueChange={([v]) => updateSettings({ customQuality: v })} min={10} max={100} step={5} />
            </div>
          )}
        </div>

        <Separator />

        {/* Resolution */}
        <div className="space-y-2">
          <Label className="text-xs font-medium">Resolution (DPI)</Label>
          <Select value={settings.resolutionPreset} onValueChange={(v) => updateSettings({ resolutionPreset: v as ResolutionPreset })}>
            <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              {RESOLUTION_PRESETS.map((p) => (
                <SelectItem key={p.value} value={p.value} className="text-xs">{p.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          {settings.resolutionPreset === "custom" && (
            <div className="space-y-1 mt-2">
              <Label className="text-[10px] text-muted-foreground">Custom DPI</Label>
              <Input type="number" className="h-7 text-xs" value={settings.customDpi} onChange={(e) => updateSettings({ customDpi: Number(e.target.value) || 72 })} min={72} max={600} />
            </div>
          )}
        </div>

        <Separator />

        {/* Page Selection */}
        <div className="space-y-2">
          <Label className="text-xs font-medium">Page Selection</Label>
          <Select value={settings.pageSelection} onValueChange={(v) => updateSettings({ pageSelection: v as PageSelectionMode })}>
            <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all" className="text-xs">All Pages</SelectItem>
              <SelectItem value="first" className="text-xs">First Page</SelectItem>
              <SelectItem value="last" className="text-xs">Last Page</SelectItem>
              <SelectItem value="odd" className="text-xs">Odd Pages</SelectItem>
              <SelectItem value="even" className="text-xs">Even Pages</SelectItem>
              <SelectItem value="custom" className="text-xs">Custom Range</SelectItem>
            </SelectContent>
          </Select>
          {settings.pageSelection === "custom" && (
            <div className="space-y-1 mt-2">
              <Label className="text-[10px] text-muted-foreground">Page Range (e.g. 1-5, 8, 11-13)</Label>
              <Input className="h-7 text-xs" value={settings.customPageRange} onChange={(e) => updateSettings({ customPageRange: e.target.value })} placeholder="1-5, 8, 11-13" />
            </div>
          )}
        </div>

        <Separator />

        {/* Image Settings */}
        <div className="space-y-2">
          <Label className="text-xs font-medium">Image Size</Label>
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <Label className="text-[10px] text-muted-foreground">Width (px)</Label>
              <Input type="number" className="h-7 text-xs" value={settings.imageSettings.width || ""} onChange={(e) => updateSettings({ imageSettings: { ...settings.imageSettings, width: Number(e.target.value) || null } })} placeholder="Auto" min={1} />
            </div>
            <div className="space-y-1">
              <Label className="text-[10px] text-muted-foreground">Height (px)</Label>
              <Input type="number" className="h-7 text-xs" value={settings.imageSettings.height || ""} onChange={(e) => updateSettings({ imageSettings: { ...settings.imageSettings, height: Number(e.target.value) || null } })} placeholder="Auto" min={1} />
            </div>
          </div>
          <label className="flex items-center gap-2 text-xs cursor-pointer">
            <input type="checkbox" checked={settings.imageSettings.maintainAspectRatio} onChange={(e) => updateSettings({ imageSettings: { ...settings.imageSettings, maintainAspectRatio: e.target.checked } })} className="rounded border-gray-300" />
            <span>Maintain Aspect Ratio</span>
          </label>
        </div>

        {/* Background Color */}
        <div className="space-y-2">
          <Label className="text-xs font-medium">Background Color</Label>
          <div className="flex items-center gap-2">
            {["#ffffff", "#000000", "transparent"].map((color) => (
              <button
                key={color}
                className={`w-8 h-8 rounded border-2 ${settings.imageSettings.backgroundColor === color ? "border-blue-500" : "border-gray-200"}`}
                style={{ background: color === "transparent" ? "repeating-conic-gradient(#ccc 0% 25%, #fff 0% 50%) 50% / 8px 8px" : color }}
                onClick={() => updateSettings({ imageSettings: { ...settings.imageSettings, backgroundColor: color } })}
              />
            ))}
            <Input type="color" className="h-7 w-10 p-0 border-0" value={settings.imageSettings.backgroundColor === "transparent" ? "#ffffff" : settings.imageSettings.backgroundColor} onChange={(e) => updateSettings({ imageSettings: { ...settings.imageSettings, backgroundColor: e.target.value } })} />
          </div>
        </div>

        <Separator />

        {/* File Naming */}
        <div className="space-y-2">
          <Label className="text-xs font-medium">File Naming</Label>
          <Select value={settings.naming.pattern} onValueChange={(v) => updateSettings({ naming: { ...settings.naming, pattern: v as NamingPattern } })}>
            <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="filename-page-N" className="text-xs">filename-page-01.jpg</SelectItem>
              <SelectItem value="page-00N" className="text-xs">page-001.jpg</SelectItem>
              <SelectItem value="page-N" className="text-xs">page-1.jpg</SelectItem>
              <SelectItem value="custom" className="text-xs">Custom</SelectItem>
            </SelectContent>
          </Select>
          {settings.naming.pattern === "custom" && (
            <div className="grid grid-cols-2 gap-2 mt-2">
              <div className="space-y-1">
                <Label className="text-[10px] text-muted-foreground">Prefix</Label>
                <Input className="h-7 text-xs" value={settings.naming.prefix} onChange={(e) => updateSettings({ naming: { ...settings.naming, prefix: e.target.value } })} />
              </div>
              <div className="space-y-1">
                <Label className="text-[10px] text-muted-foreground">Suffix</Label>
                <Input className="h-7 text-xs" value={settings.naming.suffix} onChange={(e) => updateSettings({ naming: { ...settings.naming, suffix: e.target.value } })} />
              </div>
            </div>
          )}
        </div>

        <div className="bg-muted/50 rounded p-2 flex gap-2 text-xs text-muted-foreground">
          <Info className="h-4 w-4 shrink-0 mt-0.5" />
          <p>Pages are rendered using pdf.js at the selected DPI. Higher DPI produces larger but sharper images.</p>
        </div>
      </div>
    </div>
  )
}
