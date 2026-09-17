// ============================================================
// PDF to Excel - Right Sidebar (Settings)
// ============================================================


import { RotateCcw, Info } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { usePdfToExcelStore } from "@/store/pdfToExcelStore"
import { usePdfExcelOCR } from "@/hooks/usePdfExcelOCR"
import type { OutputFormat, WorksheetMode, TableDetectionMode, OcrLanguage } from "@/types/pdfToExcel"
import { OUTPUT_FORMAT_OPTIONS, WORKSHEET_MODE_OPTIONS, TABLE_DETECTION_MODE_OPTIONS, OCR_LANGUAGES, OCR_QUALITY_OPTIONS } from "@/types/pdfToExcel"

export default function PdfToExcelSettings() {
  const settings = usePdfToExcelStore((s) => s.settings)
  const updateSettings = usePdfToExcelStore((s) => s.actions.updateSettings)
  const resetSettings = usePdfToExcelStore((s) => s.actions.resetSettings)
  const { isOcrEnabled, ocrLanguage, ocrQuality, setOcrEnabled, setOcrLanguage, setOcrQuality, setWorksheetMode, setTableDetectionMode, setAutoFitColumns, setFreezeHeaderRow, togglePreserveColors, togglePreserveBorders, togglePreserveMergedCells } = usePdfExcelOCR()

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
            <button className={`p-2 rounded border text-xs text-left transition-colors ${settings.conversionMode === "standard" ? "bg-green-50 border-green-200 text-green-700" : "hover:bg-muted border-transparent"}`} onClick={() => setOcrEnabled(false)}>
              <div className="font-medium">Standard</div>
              <div className="text-[10px] text-muted-foreground mt-0.5">Text-based PDFs</div>
            </button>
            <button className={`p-2 rounded border text-xs text-left transition-colors ${settings.conversionMode === "ocr" ? "bg-green-50 border-green-200 text-green-700" : "hover:bg-muted border-transparent"}`} onClick={() => setOcrEnabled(true)}>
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
                <button key={opt.value} className={`p-2 rounded border text-xs text-left transition-colors ${ocrQuality === opt.value ? "bg-green-50 border-green-200 text-green-700" : "hover:bg-muted border-transparent"}`} onClick={() => setOcrQuality(opt.value)}>
                  <div className="font-medium">{opt.label}</div>
                </button>
              ))}
            </div>
          </div>
        </>)}

        <Separator />

        {/* Table Detection */}
        <div className="space-y-2">
          <Label className="text-xs font-medium">Table Detection</Label>
          <Select value={settings.tableDetectionMode} onValueChange={(v) => setTableDetectionMode(v as TableDetectionMode)}>
            <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>{TABLE_DETECTION_MODE_OPTIONS.map((opt) => (<SelectItem key={opt.value} value={opt.value} className="text-xs">{opt.label}</SelectItem>))}</SelectContent>
          </Select>
        </div>

        {/* Worksheet Mode */}
        <div className="space-y-2">
          <Label className="text-xs font-medium">Worksheet Mode</Label>
          <Select value={settings.worksheetMode} onValueChange={(v) => setWorksheetMode(v as WorksheetMode)}>
            <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>{WORKSHEET_MODE_OPTIONS.map((opt) => (<SelectItem key={opt.value} value={opt.value} className="text-xs">{opt.label}</SelectItem>))}</SelectContent>
          </Select>
        </div>

        <Separator />

        {/* Column Options */}
        <div className="space-y-2">
          <Label className="text-xs font-medium">Column Options</Label>
          <div className="space-y-2">
            <ToggleOption label="Auto Fit Columns" checked={settings.columnOptions.autoFitColumns} onChange={() => setAutoFitColumns(!settings.columnOptions.autoFitColumns)} />
            <ToggleOption label="Freeze Header Row" checked={settings.columnOptions.freezeHeaderRow} onChange={() => setFreezeHeaderRow(!settings.columnOptions.freezeHeaderRow)} />
          </div>
        </div>

        <Separator />

        {/* Preservation */}
        <div className="space-y-2">
          <Label className="text-xs font-medium">Preservation</Label>
          <div className="space-y-2">
            <ToggleOption label="Colors" checked={settings.preserveColors} onChange={togglePreserveColors} />
            <ToggleOption label="Borders" checked={settings.preserveBorders} onChange={togglePreserveBorders} />
            <ToggleOption label="Merged Cells" checked={settings.preserveMergedCells} onChange={togglePreserveMergedCells} />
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
      <div className={`w-8 h-4 rounded-full transition-colors relative ${checked ? "bg-green-500" : "bg-gray-300"}`}>
        <div className={`absolute top-0.5 w-3 h-3 rounded-full bg-white transition-transform ${checked ? "left-4" : "left-0.5"}`} />
      </div>
    </button>
  )
}
