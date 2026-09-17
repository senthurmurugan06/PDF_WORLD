// ============================================================
// PDF to PDF/A - Right Sidebar (Settings)
// ============================================================


import { RotateCcw, Info } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { Input } from "@/components/ui/input"
import { usePdfAToPdfStore } from "@/store/pdfAToPdfStore"
import type { PdfAStandard, ColourSpace } from "@/types/pdfA"
import { PDF_A_STANDARDS } from "@/types/pdfA"

export default function PdfASettings() {
  const settings = usePdfAToPdfStore((s) => s.settings)
  const updateSettings = usePdfAToPdfStore((s) => s.actions.updateSettings)
  const resetSettings = usePdfAToPdfStore((s) => s.actions.resetSettings)

  return (
    <div className="w-72 border-l border-border bg-card flex flex-col h-full overflow-y-auto">
      <div className="p-3 border-b border-border flex items-center justify-between">
        <h3 className="text-sm font-medium">PDF/A Settings</h3>
        <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={resetSettings}><RotateCcw className="h-3.5 w-3.5 mr-1" /> Reset</Button>
      </div>
      <div className="p-3 space-y-5">
        {/* PDF/A Standard */}
        <div className="space-y-2">
          <Label className="text-xs font-medium">PDF/A Standard</Label>
          <Select value={settings.standard} onValueChange={(v) => updateSettings({ standard: v as PdfAStandard })}>
            <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              {PDF_A_STANDARDS.map((std) => (
                <SelectItem key={std.value} value={std.value} className="text-xs">
                  <div>
                    <div className="font-medium">{std.label}</div>
                    <div className="text-[10px] text-muted-foreground">{std.conformance}</div>
                  </div>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-[10px] text-muted-foreground">
            {PDF_A_STANDARDS.find((s) => s.value === settings.standard)?.description}
          </p>
        </div>

        <Separator />

        {/* Metadata */}
        <div className="space-y-2">
          <Label className="text-xs font-medium">Document Metadata</Label>
          <div className="space-y-2">
            <Input
              placeholder="Title"
              value={settings.title}
              onChange={(e) => updateSettings({ title: e.target.value })}
              className="h-8 text-xs"
            />
            <Input
              placeholder="Author"
              value={settings.author}
              onChange={(e) => updateSettings({ author: e.target.value })}
              className="h-8 text-xs"
            />
            <Input
              placeholder="Subject"
              value={settings.subject}
              onChange={(e) => updateSettings({ subject: e.target.value })}
              className="h-8 text-xs"
            />
            <Input
              placeholder="Keywords (comma-separated)"
              value={settings.keywords}
              onChange={(e) => updateSettings({ keywords: e.target.value })}
              className="h-8 text-xs"
            />
          </div>
        </div>

        <Separator />

        {/* Colour Space */}
        <div className="space-y-2">
          <Label className="text-xs font-medium">Colour Space</Label>
          <Select value={settings.colourSpace} onValueChange={(v) => updateSettings({ colourSpace: v as ColourSpace })}>
            <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="rgb" className="text-xs">RGB</SelectItem>
              <SelectItem value="cmyk" className="text-xs">CMYK</SelectItem>
              <SelectItem value="grayscale" className="text-xs">Grayscale</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <Separator />

        {/* Repair Options */}
        <div className="space-y-2">
          <Label className="text-xs font-medium">Repair Options</Label>
          <div className="space-y-2">
            <ToggleOption label="Embed Fonts" checked={settings.embedFonts} onChange={() => updateSettings({ embedFonts: !settings.embedFonts })} />
            <ToggleOption label="Embed ICC Profile" checked={settings.embedIccProfile} onChange={() => updateSettings({ embedIccProfile: !settings.embedIccProfile })} />
            <ToggleOption label="Remove JavaScript" checked={settings.removeJavaScript} onChange={() => updateSettings({ removeJavaScript: !settings.removeJavaScript })} />
            <ToggleOption label="Remove Encryption" checked={settings.removeEncryption} onChange={() => updateSettings({ removeEncryption: !settings.removeEncryption })} />
            <ToggleOption label="Flatten Annotations" checked={settings.flattenAnnotations} onChange={() => updateSettings({ flattenAnnotations: !settings.flattenAnnotations })} />
            <ToggleOption label="Remove Unsupported Annotations" checked={settings.removeUnsupportedAnnotations} onChange={() => updateSettings({ removeUnsupportedAnnotations: !settings.removeUnsupportedAnnotations })} />
          </div>
        </div>

        <div className="bg-muted/50 rounded p-2 flex gap-2 text-xs text-muted-foreground">
          <Info className="h-4 w-4 shrink-0 mt-0.5" />
          <p>PDF/A is an ISO-standardized format for long-term archiving. Select the appropriate standard for your compliance needs.</p>
        </div>
      </div>
    </div>
  )
}

function ToggleOption({ label, checked, onChange }: { label: string; checked: boolean; onChange: () => void }) {
  return (
    <button className="flex items-center justify-between w-full p-1.5 rounded hover:bg-muted/50 transition-colors text-xs" onClick={onChange}>
      <span>{label}</span>
      <div className={`w-8 h-4 rounded-full transition-colors relative ${checked ? "bg-indigo-500" : "bg-gray-300"}`}>
        <div className={`absolute top-0.5 w-3 h-3 rounded-full bg-white transition-transform ${checked ? "left-4" : "left-0.5"}`} />
      </div>
    </button>
  )
}
