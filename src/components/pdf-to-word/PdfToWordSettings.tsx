// ============================================================
// PDF to Word - Right Sidebar (Settings)
// ============================================================


import { RotateCcw, Info } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { usePdfToWordStore } from "@/store/pdfToWordStore"
import { useOCR } from "@/hooks/useOCR"
import type { OutputFormat, OcrLanguage } from "@/types/pdfToWord"
import { OUTPUT_FORMAT_OPTIONS, OCR_LANGUAGES, CONVERSION_MODE_OPTIONS, OCR_QUALITY_OPTIONS } from "@/types/pdfToWord"

export default function PdfToWordSettings() {
  const settings = usePdfToWordStore((s) => s.settings)
  const updateSettings = usePdfToWordStore((s) => s.actions.updateSettings)
  const resetSettings = usePdfToWordStore((s) => s.actions.resetSettings)

  const {
    isOcrEnabled,
    ocrLanguage,
    ocrQuality,
    layoutMode,
    setOcrEnabled,
    setOcrLanguage,
    setOcrQuality,
    setLayoutMode,
    togglePreserveTables,
    togglePreserveImages,
    togglePreserveLists,
    togglePreserveHyperlinks,
    togglePreserveHeadersFooters,
  } = useOCR()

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
          <Select value={settings.outputFormat} onValueChange={(v) => updateSettings({ outputFormat: v as OutputFormat })}>
            <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              {OUTPUT_FORMAT_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value} className="text-xs">{opt.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Conversion Mode */}
        <div className="space-y-2">
          <Label className="text-xs font-medium">Conversion Mode</Label>
          <div className="grid grid-cols-2 gap-2">
            {CONVERSION_MODE_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                className={`p-2 rounded border text-xs text-left transition-colors ${
                  settings.conversionMode === opt.value
                    ? "bg-blue-50 border-blue-200 text-blue-700"
                    : "hover:bg-muted border-transparent"
                }`}
                onClick={() => setOcrEnabled(opt.value === "ocr")}
              >
                <div className="font-medium">{opt.label}</div>
                <div className="text-[10px] text-muted-foreground mt-0.5">{opt.description}</div>
              </button>
            ))}
          </div>
        </div>

        {/* OCR Settings (shown when OCR is enabled) */}
        {isOcrEnabled && (
          <>
            <Separator />

            <div className="space-y-2">
              <Label className="text-xs font-medium">OCR Language</Label>
              <Select value={ocrLanguage} onValueChange={(v) => setOcrLanguage(v as OcrLanguage)}>
                <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {OCR_LANGUAGES.map((lang) => (
                    <SelectItem key={lang.code} value={lang.code} className="text-xs">
                      {lang.name} ({lang.nativeName})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label className="text-xs font-medium">OCR Quality</Label>
              <div className="grid grid-cols-2 gap-2">
                {OCR_QUALITY_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    className={`p-2 rounded border text-xs text-left transition-colors ${
                      ocrQuality === opt.value
                        ? "bg-blue-50 border-blue-200 text-blue-700"
                        : "hover:bg-muted border-transparent"
                    }`}
                    onClick={() => setOcrQuality(opt.value)}
                  >
                    <div className="font-medium">{opt.label}</div>
                    <div className="text-[10px] text-muted-foreground mt-0.5">{opt.description}</div>
                  </button>
                ))}
              </div>
            </div>
          </>
        )}

        <Separator />

        {/* Layout Mode */}
        <div className="space-y-2">
          <Label className="text-xs font-medium">Layout Mode</Label>
          <div className="grid grid-cols-2 gap-2">
            <button
              className={`p-2 rounded border text-xs text-left transition-colors ${
                layoutMode === "preserve"
                  ? "bg-blue-50 border-blue-200 text-blue-700"
                  : "hover:bg-muted border-transparent"
              }`}
              onClick={() => setLayoutMode("preserve")}
            >
              <div className="font-medium">Preserve Layout</div>
              <div className="text-[10px] text-muted-foreground mt-0.5">Keep fonts, tables, images</div>
            </button>
            <button
              className={`p-2 rounded border text-xs text-left transition-colors ${
                layoutMode === "textOnly"
                  ? "bg-blue-50 border-blue-200 text-blue-700"
                  : "hover:bg-muted border-transparent"
              }`}
              onClick={() => setLayoutMode("textOnly")}
            >
              <div className="font-medium">Text Only</div>
              <div className="text-[10px] text-muted-foreground mt-0.5">Extract text only</div>
            </button>
          </div>
        </div>

        <Separator />

        {/* Preservation Options */}
        <div className="space-y-2">
          <Label className="text-xs font-medium">Preservation</Label>
          <div className="space-y-2">
            <ToggleOption
              label="Tables"
              checked={settings.preserveTables}
              onChange={togglePreserveTables}
            />
            <ToggleOption
              label="Images"
              checked={settings.preserveImages}
              onChange={togglePreserveImages}
            />
            <ToggleOption
              label="Lists"
              checked={settings.preserveLists}
              onChange={togglePreserveLists}
            />
            <ToggleOption
              label="Hyperlinks"
              checked={settings.preserveHyperlinks}
              onChange={togglePreserveHyperlinks}
            />
            <ToggleOption
              label="Headers & Footers"
              checked={settings.preserveHeadersFooters}
              onChange={togglePreserveHeadersFooters}
            />
          </div>
        </div>

        <div className="bg-muted/50 rounded p-2 flex gap-2 text-xs text-muted-foreground">
          <Info className="h-4 w-4 shrink-0 mt-0.5" />
          <p>Standard mode works with text-based PDFs. Use OCR mode for scanned documents.</p>
        </div>
      </div>
    </div>
  )
}

function ToggleOption({ label, checked, onChange }: { label: string; checked: boolean; onChange: () => void }) {
  return (
    <button
      className="flex items-center justify-between w-full p-1.5 rounded hover:bg-muted/50 transition-colors text-xs"
      onClick={onChange}
    >
      <span>{label}</span>
      <div className={`w-8 h-4 rounded-full transition-colors relative ${checked ? "bg-blue-500" : "bg-gray-300"}`}>
        <div className={`absolute top-0.5 w-3 h-3 rounded-full bg-white transition-transform ${checked ? "left-4" : "left-0.5"}`} />
      </div>
    </button>
  )
}
