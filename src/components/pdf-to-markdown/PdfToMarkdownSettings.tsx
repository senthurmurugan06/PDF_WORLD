// ============================================================
// PDF to Markdown - Settings Dialog
// ============================================================

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { usePdfToMarkdown } from "@/hooks/usePdfToMarkdown";
import type { MarkdownProfile, OcrLanguage } from "@/types/pdfMarkdown";

interface PdfToMarkdownSettingsProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const PROFILES: { value: MarkdownProfile; label: string }[] = [
  { value: "standard", label: "Standard Markdown" },
  { value: "github", label: "GitHub Flavored" },
  { value: "obsidian", label: "Obsidian" },
  { value: "notion", label: "Notion" },
  { value: "docusaurus", label: "Docusaurus" },
  { value: "mkdocs", label: "MkDocs" },
  { value: "hugo", label: "Hugo" },
  { value: "jekyll", label: "Jekyll" },
];

const OCR_LANGUAGES: { value: OcrLanguage; label: string }[] = [
  { value: "eng", label: "English" },
  { value: "fra", label: "French" },
  { value: "deu", label: "German" },
  { value: "spa", label: "Spanish" },
  { value: "ita", label: "Italian" },
  { value: "por", label: "Portuguese" },
  { value: "rus", label: "Russian" },
  { value: "jpn", label: "Japanese" },
  { value: "kor", label: "Korean" },
  { value: "chi_sim", label: "Chinese (Simplified)" },
  { value: "chi_tra", label: "Chinese (Traditional)" },
  { value: "ara", label: "Arabic" },
  { value: "hin", label: "Hindi" },
  { value: "tam", label: "Tamil" },
  { value: "nld", label: "Dutch" },
  { value: "swe", label: "Swedish" },
  { value: "nor", label: "Norwegian" },
  { value: "dan", label: "Danish" },
  { value: "fin", label: "Finnish" },
  { value: "tur", label: "Turkish" },
  { value: "pol", label: "Polish" },
  { value: "ces", label: "Czech" },
  { value: "ron", label: "Romanian" },
  { value: "hun", label: "Hungarian" },
  { value: "ell", label: "Greek" },
  { value: "heb", label: "Hebrew" },
  { value: "tha", label: "Thai" },
  { value: "vie", label: "Vietnamese" },
  { value: "ind", label: "Indonesian" },
  { value: "ukr", label: "Ukrainian" },
  { value: "bul", label: "Bulgarian" },
];

export function PdfToMarkdownSettings({
  open,
  onOpenChange,
}: PdfToMarkdownSettingsProps) {
  const { settings, setMarkdownProfile, setConversionOptions, updateSettings } =
    usePdfToMarkdown();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>PDF to Markdown Settings</DialogTitle>
        </DialogHeader>

        <div className="space-y-6 py-2">
          {/* Markdown Profile */}
          <div className="space-y-2">
            <Label>Markdown Profile</Label>
            <Select
              value={settings.markdownProfile}
              onValueChange={(v) => setMarkdownProfile(v as MarkdownProfile)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PROFILES.map((p) => (
                  <SelectItem key={p.value} value={p.value}>
                    {p.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Conversion Options */}
          <div className="space-y-3">
            <Label className="text-base">Conversion Options</Label>

            <div className="flex items-center justify-between">
              <Label className="text-sm font-normal">Preserve Headings</Label>
              <Switch
                checked={settings.conversionOptions.preserveHeadings}
                onCheckedChange={(v) =>
                  setConversionOptions({ preserveHeadings: v })
                }
              />
            </div>

            <div className="flex items-center justify-between">
              <Label className="text-sm font-normal">Preserve Lists</Label>
              <Switch
                checked={settings.conversionOptions.preserveLists}
                onCheckedChange={(v) =>
                  setConversionOptions({ preserveLists: v })
                }
              />
            </div>

            <div className="flex items-center justify-between">
              <Label className="text-sm font-normal">Preserve Tables</Label>
              <Switch
                checked={settings.conversionOptions.preserveTables}
                onCheckedChange={(v) =>
                  setConversionOptions({ preserveTables: v })
                }
              />
            </div>

            <div className="flex items-center justify-between">
              <Label className="text-sm font-normal">Extract Images</Label>
              <Switch
                checked={settings.conversionOptions.extractImages}
                onCheckedChange={(v) =>
                  setConversionOptions({ extractImages: v })
                }
              />
            </div>

            <div className="flex items-center justify-between">
              <Label className="text-sm font-normal">Preserve Links</Label>
              <Switch
                checked={settings.conversionOptions.preserveLinks}
                onCheckedChange={(v) =>
                  setConversionOptions({ preserveLinks: v })
                }
              />
            </div>

            <div className="flex items-center justify-between">
              <Label className="text-sm font-normal">Preserve Footnotes</Label>
              <Switch
                checked={settings.conversionOptions.preserveFootnotes}
                onCheckedChange={(v) =>
                  setConversionOptions({ preserveFootnotes: v })
                }
              />
            </div>

            <div className="flex items-center justify-between">
              <Label className="text-sm font-normal">Preserve Blockquotes</Label>
              <Switch
                checked={settings.conversionOptions.preserveBlockquotes}
                onCheckedChange={(v) =>
                  setConversionOptions({ preserveBlockquotes: v })
                }
              />
            </div>

            <div className="flex items-center justify-between">
              <Label className="text-sm font-normal">Preserve Code Blocks</Label>
              <Switch
                checked={settings.conversionOptions.preserveCodeBlocks}
                onCheckedChange={(v) =>
                  setConversionOptions({ preserveCodeBlocks: v })
                }
              />
            </div>

            <div className="flex items-center justify-between">
              <Label className="text-sm font-normal">
                Preserve Horizontal Rules
              </Label>
              <Switch
                checked={settings.conversionOptions.preserveHorizontalRules}
                onCheckedChange={(v) =>
                  setConversionOptions({ preserveHorizontalRules: v })
                }
              />
            </div>

            <div className="flex items-center justify-between">
              <Label className="text-sm font-normal">Preserve Page Breaks</Label>
              <Switch
                checked={settings.conversionOptions.preservePageBreaks}
                onCheckedChange={(v) =>
                  setConversionOptions({ preservePageBreaks: v })
                }
              />
            </div>

            <div className="flex items-center justify-between">
              <Label className="text-sm font-normal">
                Generate YAML Front Matter
              </Label>
              <Switch
                checked={settings.conversionOptions.generateYamlFrontMatter}
                onCheckedChange={(v) =>
                  setConversionOptions({ generateYamlFrontMatter: v })
                }
              />
            </div>
          </div>

          {/* OCR Options */}
          <div className="space-y-3">
            <Label className="text-base">OCR Settings</Label>

            <div className="flex items-center justify-between">
              <Label className="text-sm font-normal">Enable OCR</Label>
              <Switch
                checked={settings.ocrOptions.enabled}
                onCheckedChange={(v) =>
                  updateSettings({ ocrOptions: { ...settings.ocrOptions, enabled: v } })
                }
              />
            </div>

            <div className="flex items-center justify-between">
              <Label className="text-sm font-normal">Auto-detect Scanned Pages</Label>
              <Switch
                checked={settings.ocrOptions.autoDetect}
                onCheckedChange={(v) =>
                  updateSettings({ ocrOptions: { ...settings.ocrOptions, autoDetect: v } })
                }
              />
            </div>

            <div className="space-y-1">
              <Label className="text-sm font-normal">OCR Language</Label>
              <Select
                value={settings.ocrOptions.language}
                onValueChange={(v) =>
                  updateSettings({
                    ocrOptions: { ...settings.ocrOptions, language: v as OcrLanguage },
                  })
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {OCR_LANGUAGES.map((l) => (
                    <SelectItem key={l.value} value={l.value}>
                      {l.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
