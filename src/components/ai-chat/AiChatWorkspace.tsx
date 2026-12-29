// ============================================================
// AI Chat with PDF - Workspace Component
// ============================================================

import { useState, useCallback, useRef, useEffect } from "react";
import { Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAiChat } from "@/hooks/useAiChat";
import { useAiChatStore } from "@/store/aiChatStore";
import { AiChatToolbar } from "./AiChatToolbar";
import { AiChatSidebar } from "./AiChatSidebar";
import { AiChatPanel } from "./AiChatPanel";
import { AiChatCitationPanel } from "./AiChatCitationPanel";
import { AiChatSettings } from "./AiChatSettings";
import { AiChatPdfViewer } from "./AiChatPdfViewer";
import { AiChatProgress } from "./AiChatProgress";

interface AiChatWorkspaceProps {
  fileId?: string;
  /** Files already chosen on the upload screen; loaded once on mount. */
  initialFiles?: File[];
}

export default function AiChatWorkspace({
  fileId: _fileId,
  initialFiles,
}: AiChatWorkspaceProps) {
  const {
    status,
    selectedCitation,
    setSelectedCitation,
    loadPdf,
    processDocument,
  } = useAiChat();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [highlightPage, setHighlightPage] = useState<number | undefined>();

  const dropRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return () => {
      useAiChatStore.getState().reset();
    }
  }, []);

  // Load the file chosen on the upload screen so the user is not asked twice
  useEffect(() => {
    if (!initialFiles?.length) return;
    const file = initialFiles[0];
    setSelectedFile(file);
    const current = useAiChatStore.getState().document;
    if (current && current.name === file.name && current.size === file.size) return;
    void (async () => {
      await loadPdf(file);
      await processDocument(file);
    })();
  }, [initialFiles, loadPdf, processDocument]);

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
        await processDocument(file);
      }
    },
    [loadPdf, processDocument]
  );

  const handleFileSelect = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const fileList = e.target.files;
      if (fileList && fileList.length > 0) {
        const file = fileList[0];
        setSelectedFile(file);
        await loadPdf(file);
        await processDocument(file);
      }
      e.target.value = "";
    },
    [loadPdf, processDocument]
  );

  const handleCitationClick = useCallback(
    (citation: { pageNumber: number }) => {
      setHighlightPage(citation.pageNumber);
    },
    []
  );

  // Keyboard shortcuts
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey) {
        switch (e.key.toLowerCase()) {
          case "o":
            e.preventDefault();
            fileInputRef.current?.click();
            break;
        }
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  return (
    <div className="flex flex-col h-full bg-background">
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf"
        className="hidden"
        onChange={handleFileSelect}
      />

      <AiChatToolbar
        onSettingsOpen={() => setSettingsOpen(true)}
        isDarkMode={isDarkMode}
        onToggleDarkMode={() => setIsDarkMode((d) => !d)}
      />

      {/* Main Content */}
      <div className="flex flex-1 min-h-0">
        {/* Left Sidebar */}
        <AiChatSidebar onOpen={() => fileInputRef.current?.click()} />

        {/* Center: PDF Viewer + Chat */}
        <div className="flex-1 flex min-h-0">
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
                  Upload a PDF to chat with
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

          {/* Processing */}
          {(status === "loading" || status === "extracting" || status === "chunking" || status === "ocr-running" || status === "ocr-detecting") && (
            <div className="flex-1 flex flex-col items-center justify-center">
              <div className="text-center">
                <div className="animate-spin w-8 h-8 border-2 border-primary border-t-transparent rounded-full mx-auto mb-4" />
                <p className="text-sm text-muted-foreground">
                  {status === "loading" && "Loading PDF..."}
                  {status === "extracting" && "Extracting text..."}
                  {status === "chunking" && "Processing document..."}
                  {(status === "ocr-running" || status === "ocr-detecting") && "Running OCR..."}
                </p>
              </div>
            </div>
          )}

          {/* Chat + PDF Split View */}
          {(status === "ready" || status === "chatting" || status === "error") && (
            <>
              {/* PDF Viewer */}
              <div className="w-1/2 border-r">
                <AiChatPdfViewer file={selectedFile} highlightPage={highlightPage} />
              </div>

              {/* Chat Panel */}
              <div className="w-1/2">
                <AiChatPanel onCitationClick={handleCitationClick} />
              </div>
            </>
          )}
        </div>

        {/* Right Sidebar - Citations */}
        <AiChatCitationPanel
          citation={selectedCitation}
          onClose={() => setSelectedCitation(null)}
        />
      </div>

      {/* Progress */}
      <AiChatProgress />

      {/* Settings Dialog */}
      <AiChatSettings open={settingsOpen} onOpenChange={setSettingsOpen} />
    </div>
  );
}
