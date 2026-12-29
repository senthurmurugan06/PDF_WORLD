// ============================================================
// PDF to Markdown - Workspace Component
// ============================================================

import { useState, useCallback, useRef, useEffect } from "react";
import {
  Upload,
  FileText,
  AlertCircle,
  CheckCircle2,
  Loader2,
  Clock,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { usePdfToMarkdown } from "@/hooks/usePdfToMarkdown";
import { usePdfMarkdownStore } from "@/store/pdfMarkdownStore";
import { PdfToMarkdownToolbar } from "./PdfToMarkdownToolbar";
import { PdfViewer } from "./PdfViewer";
import { MarkdownViewer } from "./MarkdownViewer";
import { PdfToMarkdownSettings } from "./PdfToMarkdownSettings";
import { PdfToMarkdownExport } from "./PdfToMarkdownExport";
import { PdfToMarkdownProgress } from "./PdfToMarkdownProgress";
import { PdfToMarkdownStatistics } from "./PdfToMarkdownStatistics";
import { ContinueToAnotherTool } from "./ContinueToAnotherTool";

interface PdfToMarkdownWorkspaceProps {
  fileId?: string;
  /** Files already chosen on the upload screen; loaded once on mount. */
  initialFiles?: File[];
}

export default function PdfToMarkdownWorkspace({
  fileId: _fileId,
  initialFiles,
}: PdfToMarkdownWorkspaceProps) {
  const {
    document: doc,
    status,
    previewMode,
    loadPdf,
    convertPdf,
  } = usePdfToMarkdown();

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [recentFiles, setRecentFiles] = useState<
    { name: string; size: number; date: Date }[]
  >([]);

  const dropRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Fresh session on unmount; load guard below re-loads after a
  // StrictMode remount because the store document was cleared.
  useEffect(() => {
    return () => {
      usePdfMarkdownStore.getState().reset();
    }
  }, []);

  // Load the file chosen on the upload screen so the user is not asked twice
  useEffect(() => {
    if (!initialFiles?.length) return;
    const file = initialFiles[0];
    setSelectedFile(file);
    const current = usePdfMarkdownStore.getState().document;
    if (current && current.name === file.name && current.size === file.size) return;
    void loadPdf(file);
  }, [initialFiles, loadPdf]);

  // Handle file drop
  const handleDrop = useCallback(
    async (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();

      const files = Array.from(e.dataTransfer.files).filter((f) =>
        f.type.includes("pdf")
      );
      if (files.length > 0) {
        const file = files[0];
        setSelectedFile(file);
        await loadPdf(file);
        setRecentFiles((prev) => [
          {
            name: file.name,
            size: file.size,
            date: new Date(),
          },
          ...prev.slice(0, 9),
        ]);
      }
    },
    [loadPdf]
  );

  const handleFileSelect = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const fileList = e.target.files;
      if (fileList && fileList.length > 0) {
        const file = fileList[0];
        setSelectedFile(file);
        await loadPdf(file);
        setRecentFiles((prev) => [
          {
            name: file.name,
            size: file.size,
            date: new Date(),
          },
          ...prev.slice(0, 9),
        ]);
      }
      e.target.value = "";
    },
    [loadPdf]
  );

  const handleConvert = useCallback(async () => {
    if (selectedFile) {
      await convertPdf(selectedFile);
    }
  }, [selectedFile, convertPdf]);

  // Keyboard shortcuts
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey) {
        switch (e.key.toLowerCase()) {
          case "o":
            e.preventDefault();
            fileInputRef.current?.click();
            break;
          case "enter":
            e.preventDefault();
            if (status === "loaded") handleConvert();
            break;
          case "s":
            e.preventDefault();
            if (status === "completed") setExportOpen(true);
            break;
        }
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [status, handleConvert]);

  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <div className="flex flex-col h-full bg-background">
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf"
        className="hidden"
        onChange={handleFileSelect}
      />

      <PdfToMarkdownToolbar
        onSettingsOpen={() => setSettingsOpen(true)}
        onExportOpen={() => setExportOpen(true)}
        isDarkMode={isDarkMode}
        onToggleDarkMode={() => setIsDarkMode((d) => !d)}
      />

      {/* Main Content */}
      <div className="flex flex-1 min-h-0">
        {/* Left Sidebar */}
        <div className="w-56 border-r hidden lg:flex flex-col bg-background">
          <div className="p-2 border-b">
            <Button
              variant="outline"
              size="sm"
              className="w-full"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload className="w-4 h-4 mr-1" />
              Upload PDF
            </Button>
          </div>

          {/* Document Info */}
          {doc && (
            <div className="p-2 border-b space-y-1">
              <div className="flex items-center gap-2 text-sm font-medium truncate">
                <FileText className="w-4 h-4 shrink-0 text-primary" />
                <span className="truncate">{doc.name}</span>
              </div>
              <div className="text-xs text-muted-foreground">
                {doc.pageCount} pages · {formatFileSize(doc.size)}
              </div>
              <div className="flex items-center gap-1 text-xs">
                {status === "completed" ? (
                  <CheckCircle2 className="w-3 h-3 text-green-500" />
                ) : status === "error" ? (
                  <AlertCircle className="w-3 h-3 text-destructive" />
                ) : status === "idle" || status === "loaded" ? (
                  <Clock className="w-3 h-3 text-muted-foreground" />
                ) : (
                  <Loader2 className="w-3 h-3 animate-spin text-primary" />
                )}
                <span className="text-muted-foreground capitalize">{status}</span>
              </div>
            </div>
          )}

          {/* Recent Files */}
          <div className="flex-1 overflow-auto">
            <div className="p-2">
              <div className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2">
                Recent
              </div>
              {recentFiles.length === 0 ? (
                <div className="text-xs text-muted-foreground/60 text-center py-4">
                  No recent files
                </div>
              ) : (
                <div className="space-y-1">
                  {recentFiles.map((f, i) => (
                    <button
                      key={`${f.name}-${i}`}
                      onClick={async () => {
                        // Re-create File object from recent list
                        // In a real app, we'd store the file reference
                      }}
                      className="w-full text-left text-xs p-1.5 rounded hover:bg-muted truncate flex items-center gap-1.5"
                    >
                      <FileText className="w-3 h-3 shrink-0" />
                      <span className="truncate">{f.name}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Statistics */}
          <PdfToMarkdownStatistics />

          {/* Continue to Tool */}
          {status === "completed" && (
            <div className="p-2 border-t">
              <ContinueToAnotherTool />
            </div>
          )}
        </div>

        {/* Center Content */}
        <div className="flex-1 flex flex-col min-h-0">
          {/* Drop Zone / Upload Area */}
          {status === "idle" && (
            <div
              ref={dropRef}
              onDrop={handleDrop}
              onDragOver={(e) => {
                e.preventDefault();
                e.stopPropagation();
              }}
              className="flex-1 flex flex-col items-center justify-center"
            >
              <div className="border-2 border-dashed rounded-xl p-12 text-center max-w-md w-full mx-4 hover:border-primary/50 transition-colors">
                <Upload className="w-12 h-12 mx-auto mb-4 text-muted-foreground/40" />
                <h3 className="text-lg font-semibold mb-2">
                  Upload a PDF to convert
                </h3>
                <p className="text-sm text-muted-foreground mb-4">
                  Drag & drop a PDF file here, or click to browse
                </p>
                <Button onClick={() => fileInputRef.current?.click()}>
                  <Upload className="w-4 h-4 mr-2" />
                  Choose PDF
                </Button>
                <p className="text-xs text-muted-foreground mt-4">
                  Supports standard, scanned, and password-protected PDFs
                  <br />
                  Keyboard: Ctrl+O to upload
                </p>
              </div>
            </div>
          )}

          {/* Preview Area */}
          {status !== "idle" && (
            <div className="flex-1 min-h-0">
              {previewMode === "split" && (
                <div className="flex h-full">
                  <div className="w-1/2 border-r">
                    <PdfViewer file={selectedFile} />
                  </div>
                  <div className="w-1/2">
                    <MarkdownViewer />
                  </div>
                </div>
              )}
              {previewMode === "pdf" && (
                <div className="h-full">
                  <PdfViewer file={selectedFile} />
                </div>
              )}
              {previewMode === "markdown" && (
                <div className="h-full">
                  <MarkdownViewer />
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Progress Bar */}
      <PdfToMarkdownProgress />

      {/* Dialogs */}
      <PdfToMarkdownSettings
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
      />
      <PdfToMarkdownExport
        open={exportOpen}
        onOpenChange={setExportOpen}
      />
    </div>
  );
}
