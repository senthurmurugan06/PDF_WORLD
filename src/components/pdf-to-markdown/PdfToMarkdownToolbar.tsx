// ============================================================
// PDF to Markdown Toolbar
// ============================================================

import { useCallback, useRef } from "react";
import {
  Upload,
  Play,
  Square,
  Settings,
  Moon,
  Sun,
  FileCode2,
  Columns2,
  FileText,
  Loader2,
  Download,
  RotateCcw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCancelGuard } from "@/hooks/useCancelGuard"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { usePdfToMarkdown } from "@/hooks/usePdfToMarkdown";
import type { MarkdownProfile } from "@/types/pdfMarkdown";

interface PdfToMarkdownToolbarProps {
  onSettingsOpen: () => void;
  onExportOpen: () => void;
  isDarkMode: boolean;
  onToggleDarkMode: () => void;
}

const PROFILES: { value: MarkdownProfile; label: string }[] = [
  { value: "standard", label: "Standard" },
  { value: "github", label: "GitHub" },
  { value: "obsidian", label: "Obsidian" },
  { value: "notion", label: "Notion" },
  { value: "docusaurus", label: "Docusaurus" },
  { value: "mkdocs", label: "MkDocs" },
  { value: "hugo", label: "Hugo" },
  { value: "jekyll", label: "Jekyll" },
];

export function PdfToMarkdownToolbar({
  onSettingsOpen,
  onExportOpen,
  isDarkMode,
  onToggleDarkMode,
}: PdfToMarkdownToolbarProps) {
  const {
    document: doc,
    status,
    previewMode,
    setPreviewMode,
    setMarkdownProfile,
    settings,
    isConverting,
    loadPdf,
    convertPdf,
    cancelConversion,
    resetAll,
  } = usePdfToMarkdown();
  const cancelGuarded = useCancelGuard(isConverting);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const files = e.target.files;
      if (files && files.length > 0) {
        loadPdf(files[0]);
      }
      e.target.value = "";
    },
    [loadPdf]
  );

  const handleConvert = useCallback(() => {
    if (!doc?.file) return;
    convertPdf(doc.file);
  }, [doc, convertPdf]);

  const handleUploadClick = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  return (
    <div className="flex items-center gap-2 px-4 py-2 border-b bg-background">
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf"
        className="hidden"
        onChange={handleFileChange}
      />

      <Button variant="outline" size="sm" onClick={handleUploadClick}>
        <Upload className="w-4 h-4 mr-1" />
        Upload
      </Button>

      <Button
        variant="default"
        size="sm"
        onClick={handleConvert}
        disabled={!doc || isConverting}
      >
        {isConverting ? (
          <>
            <Loader2 className="w-4 h-4 mr-1 animate-spin" />
            Converting...
          </>
        ) : (
          <>
            <Play className="w-4 h-4 mr-1" />
            Convert
          </>
        )}
      </Button>

      {isConverting && (
        <Button variant="destructive" size="sm" onClick={cancelConversion} disabled={cancelGuarded}>
          <Square className="w-4 h-4 mr-1" />
          Cancel
        </Button>
      )}

      <Separator orientation="vertical" className="h-6 mx-1" />

      <Select
        value={settings.markdownProfile}
        onValueChange={(v) => setMarkdownProfile(v as MarkdownProfile)}
      >
        <SelectTrigger className="w-[130px] h-8">
          <SelectValue placeholder="Profile" />
        </SelectTrigger>
        <SelectContent>
          {PROFILES.map((p) => (
            <SelectItem key={p.value} value={p.value}>
              {p.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Separator orientation="vertical" className="h-6 mx-1" />

      <Button
        variant={previewMode === "pdf" ? "default" : "ghost"}
        size="sm"
        onClick={() => setPreviewMode("pdf")}
        title="PDF Preview"
      >
        <FileText className="w-4 h-4" />
      </Button>
      <Button
        variant={previewMode === "split" ? "default" : "ghost"}
        size="sm"
        onClick={() => setPreviewMode("split")}
        title="Split View"
      >
        <Columns2 className="w-4 h-4" />
      </Button>
      <Button
        variant={previewMode === "markdown" ? "default" : "ghost"}
        size="sm"
        onClick={() => setPreviewMode("markdown")}
        title="Markdown Preview"
      >
        <FileCode2 className="w-4 h-4" />
      </Button>

      <Separator orientation="vertical" className="h-6 mx-1" />

      <Button
        variant="ghost"
        size="sm"
        onClick={onExportOpen}
        disabled={status !== "completed"}
        title="Export"
      >
        <Download className="w-4 h-4" />
      </Button>

      <Button variant="ghost" size="sm" onClick={onSettingsOpen} title="Settings">
        <Settings className="w-4 h-4" />
      </Button>

      <Button
        variant="ghost"
        size="sm"
        onClick={onToggleDarkMode}
        title="Toggle Dark Mode"
      >
        {isDarkMode ? (
          <Sun className="w-4 h-4" />
        ) : (
          <Moon className="w-4 h-4" />
        )}
      </Button>

      <Button
        variant="ghost"
        size="sm"
        onClick={resetAll}
        disabled={status === "idle"}
        title="Reset"
      >
        <RotateCcw className="w-4 h-4" />
      </Button>
    </div>
  );
}
