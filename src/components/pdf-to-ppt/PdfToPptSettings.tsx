// ============================================================
// PDF to PowerPoint - Right Sidebar (Settings)
// ============================================================


import { RotateCcw, Info } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { usePdfToPptStore } from "@/store/pdfToPptStore"
import { usePdfToPptOCR } from "@/hooks/usePdfToPptOCR"
import type { OutputFormat, SlideLayout, OcrLanguage } from "@/types/pdfToPpt"
import { OUTPUT_FORMAT_OPTIONS, SLIDE_SIZE_OPTIONS, SLIDE_LAYOUT_OPTIONS, OCR_LANGUAGES, OCR_QUALITY_OPTIONS } from "@/types/pdfToPpt"

export default function PdfToPptSettings() {
  const settings = usePdfToPptStore((s) => s.settings)
  const updateSettings = usePdfToPptStore((s) => s.actions.updateSettings)
  const resetSettings = usePdfToPptStore((s) => s.actions.resetSettings)
  const { isOcrEnabled, ocrLanguage, ocrQuality, setOcrEnabled, setOcrLanguage, setOcrQuality, setSlideSize, setSlideLayout, togglePreserveTables, togglePreserveImages, togglePreserveLists, togglePreserveHyperlinks } = usePdfToPptOCR()

  return (
    <div className="w-72 border-l border-border bg-card flex flex-col h-full overflow-y-auto">
      <div className="p-3 border-b border-border flex items-center justify-between">
        <h3 className="text-sm font-medium">Settings</h3>
        <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={resetSettings}><RotateCcw className="h-3.5 w-3.5 mr-1" /> Reset</Button>
      </div>
      <div className="p-3 space-y-5">
        {/* Output Format */}
        <div className="space-y-2">
          <Label className="text-xs font-medium">Output Format</Label>
          <Select value={settings.outputFormat} onValueChange={(v) => updateSettings({ outputFormat: v as OutputFormat })}>
            <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>{OUTPUT_FORMAT_OPTIONS.map((opt) => (<SelectItem key={opt.value} value={opt.value} className="text-xs">{opt.label}</SelectItem>))}</SelectContent>
          </Select>
        </div>

        {/* Conversion Mode */}
        <div className="space-y-2">
          <Label className="text-xs font-medium">Conversion Mode</Label>
          <div className="grid grid-cols-2 gap-2">
            <button className={`p-2 rounded border text-xs text-left transition-colors ${settings.conversionMode === "standard" ? "bg-blue-50 border-blue-200 text-blue-700" : "hover:bg-muted border-transparent"}`} onClick={() => setOcrEnabled(false)}>
              <div className="font-medium">Standard</div>
              <div className="text-[10px] text-muted-foreground mt-0.5">Text-based PDFs</div>
            </button>
            <button className={`p-2 rounded border text-xs text-left transition-colors ${settings.conversionMode === "ocr" ? "bg-blue-50 border-blue-200 text-blue-700" : "hover:bg-muted border-transparent"}`} onClick={() => setOcrEnabled(true)}>
              <div className="font-medium">OCR</div>
              <div className="text-[10px] text-muted-foreground mt-0.5">Scanned PDFs</div>
            </button>
          </div>
        </div>

        {isOcrEnabled && (<>
          <Separator />
          <div className="space-y-2">
            <Label className="text-xs font-medium">OCR Language</Label>
            <Select value={ocrLanguage} onValueChange={(v) => setOcrLanguage(v as OcrLanguage)}>
              <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
              <SelectContent>{OCR_LANGUAGES.map((lang) => (<SelectItem key={lang.code} value={lang.code} className="text-xs">{lang.name}</SelectItem>))}</SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label className="text-xs font-medium">OCR Quality</Label>
            <div className="grid grid-cols-2 gap-2">
              {OCR_QUALITY_OPTIONS.map((opt) => (
                <button key={opt.value} className={`p-2 rounded border text-xs text-left transition-colors ${ocrQuality === opt.value ? "bg-blue-50 border-blue-200 text-blue-700" : "hover:bg-muted border-transparent"}`} onClick={() => setOcrQuality(opt.value)}>
                  <div className="font-medium">{opt.label}</div>
                </button>
              ))}
            </div>
          </div>
        </>)}

        <Separator />

        {/* Slide Settings */}
        <div className="space-y-2">
          <Label className="text-xs font-medium">Slide Size</Label>
          <div className="grid grid-cols-2 gap-2">
            {SLIDE_SIZE_OPTIONS.map((opt) => (
              <button key={opt.value} className={`p-2 rounded border text-xs text-left transition-colors ${settings.slideSize === opt.value ? "bg-blue-50 border-blue-200 text-blue-700" : "hover:bg-muted border-transparent"}`} onClick={() => setSlideSize(opt.value)}>
                <div className="font-medium">{opt.label}</div>
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <Label className="text-xs font-medium">Slide Layout</Label>
          <Select value={settings.slideLayout} onValueChange={(v) => setSlideLayout(v as SlideLayout)}>
            <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>{SLIDE_LAYOUT_OPTIONS.map((opt) => (<SelectItem key={opt.value} value={opt.value} className="text-xs">{opt.label}</SelectItem>))}</SelectContent>
          </Select>
        </div>

        <Separator />

        {/* Preservation */}
        <div className="space-y-2">
          <Label className="text-xs font-medium">Preservation</Label>
          <div className="space-y-2">
            <ToggleOption label="Tables" checked={settings.preserveTables} onChange={togglePreserveTables} />
            <ToggleOption label="Images" checked={settings.preserveImages} onChange={togglePreserveImages} />
            <ToggleOption label="Lists" checked={settings.preserveLists} onChange={togglePreserveLists} />
            <ToggleOption label="Hyperlinks" checked={settings.preserveHyperlinks} onChange={togglePreserveHyperlinks} />
          </div>
        </div>

        <div className="bg-muted/50 rounded p-2 flex gap-2 text-xs text-muted-foreground">
          <Info className="h-4 w-4 shrink-0 mt-0.5" />
          <p>Standard mode works with text-based PDFs. Use OCR for scanned documents.</p>
        </div>
      </div>
    </div>
  )
}

function ToggleOption({ label, checked, onChange }: { label: string; checked: boolean; onChange: () => void }) {
  return (
    <button className="flex items-center justify-between w-full p-1.5 rounded hover:bg-muted/50 transition-colors text-xs" onClick={onChange}>
      <span>{label}</span>
      <div className={`w-8 h-4 rounded-full transition-colors relative ${checked ? "bg-blue-500" : "bg-gray-300"}`}>
        <div className={`absolute top-0.5 w-3 h-3 rounded-full bg-white transition-transform ${checked ? "left-4" : "left-0.5"}`} />
      </div>
    </button>
  )
}
