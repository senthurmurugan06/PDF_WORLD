// ============================================================
// PDF to Markdown - Export Dialog
// ============================================================

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { usePdfToMarkdown } from "@/hooks/usePdfToMarkdown";
import type { PdfMarkdownExportFormat } from "@/types/pdfMarkdown";

interface PdfToMarkdownExportProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const EXPORT_FORMATS: { value: PdfMarkdownExportFormat; label: string; description: string }[] = [
  { value: "markdown", label: "Markdown (.md)", description: "Standard markdown file" },
  { value: "html", label: "HTML", description: "Formatted HTML document" },
  { value: "txt", label: "Plain Text", description: "Stripped text content" },
  { value: "zip", label: "ZIP Package", description: "Markdown + images bundle" },
];

export function PdfToMarkdownExport({
  open,
  onOpenChange,
}: PdfToMarkdownExportProps) {
  const { exportMarkdown, markdownResult, images } = usePdfToMarkdown();
  const [format, setFormat] = useState<PdfMarkdownExportFormat>("markdown");
  const [includeImages, setIncludeImages] = useState(true);
  const [includeMetadata, setIncludeMetadata] = useState(true);
  const [packageName, setPackageName] = useState("converted-document");
  const [exporting, setExporting] = useState(false);

  const handleExport = async () => {
    if (!markdownResult) return;

    setExporting(true);
    try {
      await exportMarkdown(format, {
        format,
        includeImages,
        includeMetadata,
        zipPackageName: packageName,
      });
      onOpenChange(false);
    } catch {
      // Error handled by hook
    } finally {
      setExporting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Export Markdown</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="space-y-2">
            <Label>Format</Label>
            <Select value={format} onValueChange={(v) => setFormat(v as PdfMarkdownExportFormat)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {EXPORT_FORMATS.map((f) => (
                  <SelectItem key={f.value} value={f.value}>
                    <div>
                      <div className="font-medium">{f.label}</div>
                      <div className="text-xs text-muted-foreground">{f.description}</div>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {format === "zip" && (
            <div className="space-y-2">
              <Label>Package Name</Label>
              <Input
                value={packageName}
                onChange={(e) => setPackageName(e.target.value)}
                placeholder="converted-document"
              />
            </div>
          )}

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label className="text-sm font-normal">Include Images</Label>
              <Switch
                checked={includeImages}
                onCheckedChange={setIncludeImages}
                disabled={images.length === 0}
              />
            </div>

            <div className="flex items-center justify-between">
              <Label className="text-sm font-normal">Include Metadata</Label>
              <Switch checked={includeMetadata} onCheckedChange={setIncludeMetadata} />
            </div>
          </div>

          <div className="text-xs text-muted-foreground">
            {markdownResult?.statistics.wordCount.toLocaleString() || 0} words ·{" "}
            {images.length} images ·{" "}
            {markdownResult?.statistics.totalPages || 0} pages
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleExport} disabled={exporting || !markdownResult}>
            {exporting ? "Exporting..." : "Export"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
