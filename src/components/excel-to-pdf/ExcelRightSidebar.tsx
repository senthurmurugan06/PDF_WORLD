// ============================================================
// Excel to PDF - Right Sidebar (Settings)
// ============================================================


import { RotateCcw, Info, ChevronDown, ChevronRight } from "lucide-react"
import { useState } from "react"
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
import { Switch } from "@/components/ui/switch"
import { useExcelToPdfStore } from "@/store/excelToPdfStore"
import type {
  PageSizeKey,
  Orientation,
  MarginPresetKey,
  ScalingMode,
} from "@/types/excel"
import { PAGE_SIZES, MARGIN_PRESETS, SCALING_OPTIONS } from "@/types/excel"

export default function ExcelRightSidebar() {
  const settings = useExcelToPdfStore((s) => s.settings)
  const updateSettings = useExcelToPdfStore((s) => s.actions.updateSettings)
  const resetSettings = useExcelToPdfStore((s) => s.actions.resetSettings)
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({
    page: true,
    scaling: true,
    print: false,
    preserve: false,
    advanced: false,
    metadata: false,
  })

  const toggleSection = (key: string) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }))
  }

  const SectionHeader = ({ title, sectionKey }: { title: string; sectionKey: string }) => (
    <button
      onClick={() => toggleSection(sectionKey)}
      className="flex items-center justify-between w-full text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
    >
      {title}
      {openSections[sectionKey] ? (
        <ChevronDown className="h-3.5 w-3.5" />
      ) : (
        <ChevronRight className="h-3.5 w-3.5" />
      )}
    </button>
  )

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

      <div className="p-3 space-y-4">
        {/* Page Settings */}
        <div className="space-y-3">
          <SectionHeader title="Page Settings" sectionKey="page" />
          {openSections.page && (
            <>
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
                    <SelectItem value="auto" className="text-xs">Auto</SelectItem>
                    <SelectItem value="portrait" className="text-xs">Portrait</SelectItem>
                    <SelectItem value="landscape" className="text-xs">Landscape</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label className="text-xs font-medium">Margins</Label>
                <Select
                  value={settings.margins.preset}
                  onValueChange={(v) =>
                    updateSettings({
                      margins: { ...settings.margins, preset: v as MarginPresetKey },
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
                                margins: { ...settings.margins, [key]: Number(e.target.value) || 0 },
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
            </>
          )}
        </div>

        <Separator />

        {/* Scaling */}
        <div className="space-y-3">
          <SectionHeader title="Scaling" sectionKey="scaling" />
          {openSections.scaling && (
            <>
              <div className="space-y-2">
                <Label className="text-xs font-medium">Scaling Mode</Label>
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

              {settings.scaling === "customPercent" && (
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <Label className="text-[10px] text-muted-foreground">Scale %</Label>
                    <span className="text-[10px] text-muted-foreground">
                      {settings.customScalePercent}%
                    </span>
                  </div>
                  <Slider
                    value={[settings.customScalePercent]}
                    onValueChange={([v]) => updateSettings({ customScalePercent: v })}
                    min={10}
                    max={200}
                    step={5}
                  />
                </div>
              )}
            </>
          )}
        </div>

        <Separator />

        {/* Print Options */}
        <div className="space-y-3">
          <SectionHeader title="Print Options" sectionKey="print" />
          {openSections.print && (
            <div className="space-y-2">
              {[
                { key: "showGridlines" as const, label: "Show Gridlines" },
                { key: "printRowHeaders" as const, label: "Row Headers" },
                { key: "printColumnHeaders" as const, label: "Column Headers" },
                { key: "repeatHeaderRow" as const, label: "Repeat Header Row" },
                { key: "repeatFirstColumn" as const, label: "Repeat First Column" },
                { key: "respectPrintArea" as const, label: "Respect Print Area" },
                { key: "printComments" as const, label: "Print Comments" },
                { key: "includeHiddenSheets" as const, label: "Include Hidden Sheets" },
              ].map(({ key, label }) => (
                <label key={key} className="flex items-center gap-2 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.printOptions[key]}
                    onChange={(e) =>
                      updateSettings({
                        printOptions: { ...settings.printOptions, [key]: e.target.checked },
                      })
                    }
                    className="rounded border-gray-300"
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          )}
        </div>

        <Separator />

        {/* Preserve Options */}
        <div className="space-y-3">
          <SectionHeader title="Preserve Options" sectionKey="preserve" />
          {openSections.preserve && (
            <div className="space-y-2">
              {[
                { key: "hyperlinks" as const, label: "Hyperlinks" },
                { key: "charts" as const, label: "Charts" },
                { key: "images" as const, label: "Images" },
                { key: "cellColors" as const, label: "Cell Colors" },
                { key: "conditionalFormatting" as const, label: "Conditional Formatting" },
                { key: "mergedCells" as const, label: "Merged Cells" },
              ].map(({ key, label }) => (
                <div key={key} className="flex items-center justify-between">
                  <Label className="text-xs">{label}</Label>
                  <Switch
                    checked={settings.preserveOptions[key]}
                    onCheckedChange={(v) =>
                      updateSettings({
                        preserveOptions: { ...settings.preserveOptions, [key]: v },
                      })
                    }
                  />
                </div>
              ))}
            </div>
          )}
        </div>

        <Separator />

        {/* Advanced Options */}
        <div className="space-y-3">
          <SectionHeader title="Advanced Options" sectionKey="advanced" />
          {openSections.advanced && (
            <div className="space-y-3">
              {[
                { key: "ignoreBlankPages" as const, label: "Ignore Blank Pages" },
                { key: "compressImages" as const, label: "Compress Images" },
                { key: "optimizePdfSize" as const, label: "Optimize PDF Size" },
                { key: "highQuality" as const, label: "High Quality" },
                { key: "embedFonts" as const, label: "Embed Fonts" },
              ].map(({ key, label }) => (
                <div key={key} className="flex items-center justify-between">
                  <Label className="text-xs">{label}</Label>
                  <Switch
                    checked={settings.advancedOptions[key]}
                    onCheckedChange={(v) =>
                      updateSettings({
                        advancedOptions: { ...settings.advancedOptions, [key]: v },
                      })
                    }
                  />
                </div>
              ))}

              <div className="flex items-center justify-between">
                <Label className="text-xs">Password Protect PDF</Label>
                <Switch
                  checked={settings.advancedOptions.passwordProtect}
                  onCheckedChange={(v) =>
                    updateSettings({
                      advancedOptions: { ...settings.advancedOptions, passwordProtect: v },
                    })
                  }
                />
              </div>

              {settings.advancedOptions.passwordProtect && (
                <div className="space-y-1">
                  <Label className="text-[10px] text-muted-foreground">Output Password</Label>
                  <Input
                    type="password"
                    className="h-7 text-xs"
                    value={settings.advancedOptions.outputPassword}
                    onChange={(e) =>
                      updateSettings({
                        advancedOptions: { ...settings.advancedOptions, outputPassword: e.target.value },
                      })
                    }
                    placeholder="Password for output PDF"
                  />
                </div>
              )}

              <div className="space-y-1">
                <Label className="text-[10px] text-muted-foreground">Watermark Text (Optional)</Label>
                <Input
                  className="h-7 text-xs"
                  value={settings.advancedOptions.watermark}
                  onChange={(e) =>
                    updateSettings({
                      advancedOptions: { ...settings.advancedOptions, watermark: e.target.value },
                    })
                  }
                  placeholder="e.g., CONFIDENTIAL"
                />
              </div>
            </div>
          )}
        </div>

        <Separator />

        {/* Metadata */}
        <div className="space-y-3">
          <SectionHeader title="PDF Metadata" sectionKey="metadata" />
          {openSections.metadata && (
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
          )}
        </div>

        <div className="bg-muted/50 rounded p-2 flex gap-2 text-xs text-muted-foreground">
          <Info className="h-4 w-4 shrink-0 mt-0.5" />
          <p>
            Worksheets are rendered to canvas and embedded as images in the PDF.
            Formatting is preserved as closely as possible.
          </p>
        </div>
      </div>
    </div>
  )
}
