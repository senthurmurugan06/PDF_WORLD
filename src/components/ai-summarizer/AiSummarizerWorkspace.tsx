// ============================================================
// AI Summarizer - Main Workspace Component
// Enterprise-grade AI document summarization workspace
// ============================================================

import { useCallback, useEffect, useRef, useState } from "react"
import { Link } from "react-router-dom"
import { useShallow } from "zustand/react/shallow"
import { useAiSummarizerStore } from "@/store/aiSummarizerStore"
import { AiSummaryToolbar } from "./AiSummaryToolbar"
import { AiSummarySidebar } from "./AiSummarySidebar"
import { AiSummaryPdfViewer } from "./AiSummaryPdfViewer"
import { AiSummaryViewer } from "./AiSummaryViewer"
import { AiSummarySettings } from "./AiSummarySettings"
import { AiSummaryExport } from "./AiSummaryExport"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  Upload,
  FileText,
  Loader2,
  AlertCircle,
  ArrowRight,
  Brain,
  Sparkles,
} from "lucide-react"

interface AiSummarizerWorkspaceProps {
  onCancel: () => void
}

export function AiSummarizerWorkspace({ onCancel }: AiSummarizerWorkspaceProps) {
  // No reset-on-unmount: StrictMode simulated unmount would wipe the
  // seeded selection (Phase 53.1). Stale files are replaced on the
  // next selection and cleared on tool change (clearSeededStores).
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [isDragging, setIsDragging] = useState(false)

  const {
    files,
    selectedFileId,
    currentResult,
    isProcessing,
    progress,
    error,
    showSettings,
    showExport,
    summaryType,
    summaryLength,
    actions,
  } = useAiSummarizerStore(useShallow((s) => ({
    files: s.files,
    selectedFileId: s.selectedFileId,
    currentResult: s.currentResult,
    isProcessing: s.isProcessing,
    progress: s.progress,
    error: s.error,
    showSettings: s.showSettings,
    showExport: s.showExport,
    summaryType: s.summaryType,
    summaryLength: s.summaryLength,
    actions: s.actions,
  })))

  const selectedFile = files.find((f) => f.id === selectedFileId) || null
  const hasFile = files.length > 0 && selectedFileId
  const isReady = selectedFile?.status === "ready"
  const isError = selectedFile?.status === "error"

  const handleFileChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0]
      if (file) {
        actions.addFile(file)
      }
      e.target.value = ""
    },
    [actions]
  )

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(true)
  }, [])

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(false)
  }, [])

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault()
      e.stopPropagation()
      setIsDragging(false)

      const droppedFiles = Array.from(e.dataTransfer.files)
      const pdfFile = droppedFiles.find(
        (f) => f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf")
      )
      if (pdfFile) {
        actions.addFile(pdfFile)
      }
    },
    [actions]
  )

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey) {
        switch (e.key) {
          case "o":
            e.preventDefault()
            fileInputRef.current?.click()
            break
          case "Enter":
            e.preventDefault()
            if (hasFile && isReady && !isProcessing) {
              actions.generateSummary()
            }
            break
          case "c":
            if (window.getSelection()?.toString() === "") {
              e.preventDefault()
              actions.copyToClipboard()
            }
            break
          case "s":
            e.preventDefault()
            if (currentResult) {
              actions.setShowExport(true)
            }
            break
        }
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [hasFile, isReady, isProcessing, currentResult, actions])

  return (
    <div
      className="flex flex-col h-full bg-background"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf"
        className="hidden"
        onChange={handleFileChange}
      />

      <AiSummaryToolbar onCancel={onCancel} />

      {error && (
        <div className="flex items-center gap-2 px-4 py-2 bg-destructive/10 border-b border-destructive/20">
          <AlertCircle className="h-4 w-4 text-destructive shrink-0" />
          <span className="text-sm text-destructive">{error}</span>
          <Button
            variant="ghost"
            size="sm"
            className="ml-auto h-6"
            onClick={() => actions.setShowSettings(false)}
          >
            Dismiss
          </Button>
        </div>
      )}

      <div className="flex-1 flex min-h-0">
        <AiSummarySidebar />

        <div className="flex-1 flex flex-col min-h-0">
          {!hasFile ? (
            <div className="flex-1 flex items-center justify-center">
              <div
                className={`text-center max-w-md p-12 rounded-2xl border-2 border-dashed transition-colors ${
                  isDragging
                    ? "border-primary bg-primary/5"
                    : "border-border hover:border-primary/50"
                }`}
              >
                <Brain className="h-16 w-16 mx-auto mb-4 text-primary/50" />
                <h2 className="text-xl font-semibold mb-2">
                  AI Document Summarizer
                </h2>
                <p className="text-sm text-muted-foreground mb-6">
                  Upload a PDF to generate an AI-powered summary with smart
                  extraction of key topics, findings, and recommendations.
                </p>
                <Button
                  onClick={() => fileInputRef.current?.click()}
                  size="lg"
                >
                  <Upload className="h-4 w-4 mr-2" />
                  Upload PDF
                </Button>
                <p className="text-xs text-muted-foreground mt-4">
                  Supports standard, scanned, and password-protected PDFs up to
                  1000+ pages
                </p>
              </div>
            </div>
          ) : (
            <div className="flex-1 flex flex-col lg:flex-row min-h-0">
              <AiSummaryPdfViewer />

              <div className="flex-1 flex flex-col min-h-0 border-t lg:border-t-0 lg:border-l border-border">
                {isProcessing && progress.status !== "completed" ? (
                  <div className="flex-1 flex items-center justify-center">
                    <div className="text-center">
                      <div className="relative">
                        <div className="h-16 w-16 border-4 border-primary/20 border-t-primary rounded-full animate-spin mx-auto" />
                        <Sparkles className="h-6 w-6 text-primary absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2" />
                      </div>
                      <p className="text-sm text-muted-foreground mt-4">
                        {progress.message}
                      </p>
                      <div className="w-48 h-1.5 bg-muted rounded-full mt-3 overflow-hidden">
                        <div
                          className="h-full bg-primary transition-all duration-300"
                          style={{ width: `${progress.progress}%` }}
                        />
                      </div>
                      <p className="text-xs text-muted-foreground mt-2">
                        {Math.round(progress.progress)}%
                      </p>
                    </div>
                  </div>
                ) : currentResult ? (
                  <AiSummaryViewer />
                ) : isError ? (
                  <div className="flex-1 flex items-center justify-center">
                    <div className="text-center">
                      <AlertCircle className="h-12 w-12 mx-auto mb-4 text-destructive" />
                      <p className="text-sm text-muted-foreground">
                        {selectedFile?.error || "Failed to load PDF"}
                      </p>
                      <Button
                        variant="outline"
                        size="sm"
                        className="mt-4"
                        onClick={() => actions.retryExtraction(selectedFileId!)}
                      >
                        Retry
                      </Button>
                    </div>
                  </div>
                ) : isReady ? (
                  <div className="flex-1 flex items-center justify-center">
                    <div className="text-center max-w-sm">
                      <FileText className="h-12 w-12 mx-auto mb-4 text-primary/50" />
                      <p className="text-lg font-medium">Ready to Summarize</p>
                      <p className="text-sm text-muted-foreground mt-1">
                        {selectedFile?.pageCount} pages detected. Click
                        "Generate Summary" or press Ctrl+Enter.
                      </p>
                      <div className="flex flex-wrap justify-center gap-2 mt-4">
                        <Badge variant="secondary">{summaryType}</Badge>
                        <Badge variant="outline">{summaryLength}</Badge>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="flex-1 flex items-center justify-center">
                    <div className="text-center">
                      <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4 text-muted-foreground" />
                      <p className="text-sm text-muted-foreground">
                        Processing document...
                      </p>
                    </div>
                  </div>
                )}

                {currentResult && (
                  <div className="border-t border-border px-4 py-2 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Badge variant="secondary" className="text-xs">
                        {currentResult.type}
                      </Badge>
                      <Badge variant="outline" className="text-xs">
                        {currentResult.length}
                      </Badge>
                      <span className="text-xs text-muted-foreground">
                        {currentResult.duration.toFixed(1)}s
                      </span>
                    </div>
                    <div className="relative group">
                      <Button variant="ghost" size="sm" className="text-xs">
                        Continue to... <ArrowRight className="h-3 w-3 ml-1" />
                      </Button>
                      <div className="absolute bottom-full right-0 mb-1 hidden group-hover:block bg-card border border-border rounded-lg shadow-lg p-1 min-w-[180px] z-50">
                        {[
                          { id: "ai-chat-pdf", label: "AI Chat with PDF" },
                          { id: "translate-pdf", label: "Translate PDF" },
                          { id: "pdf-to-markdown", label: "PDF to Markdown" },
                          { id: "compare-pdf", label: "Compare PDF" },
                          { id: "ocr-pdf", label: "OCR PDF" },
                          { id: "protect-pdf", label: "Protect PDF" },
                          { id: "sign-pdf", label: "Sign PDF" },
                        ].map((tool) => (
                          <Link
                            key={tool.id}
                            to={`/tools/${tool.id}`}
                            className="block px-3 py-1.5 text-sm rounded hover:bg-muted transition-colors"
                          >
                            {tool.label}
                          </Link>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      <AiSummarySettings
        open={showSettings}
        onOpenChange={actions.setShowSettings}
      />
      <AiSummaryExport
        open={showExport}
        onOpenChange={actions.setShowExport}
      />
    </div>
  )
}
