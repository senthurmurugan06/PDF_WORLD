// ============================================================
// Translate PDF - Main Workspace Component
// Enterprise-grade PDF translation workspace
// ============================================================

import { useCallback, useEffect, useRef, useState } from "react"
import { Link } from "react-router-dom"
import { useShallow } from "zustand/react/shallow"
import { useTranslatePdfStore } from "@/store/translatePdfStore"
import { TranslatePdfToolbar } from "./TranslatePdfToolbar"
import { TranslatePdfSidebar } from "./TranslatePdfSidebar"
import { TranslatePdfViewer } from "./TranslatePdfViewer"
import { TranslationViewer } from "./TranslationViewer"
import { TranslatePdfSettings } from "./TranslatePdfSettings"
import { TranslatePdfExport } from "./TranslatePdfExport"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  Upload,
  FileText,
  Loader2,
  AlertCircle,
  ArrowRight,
  Languages,
  Sparkles,
} from "lucide-react"
import {
  TRANSLATION_LANGUAGE_LABELS,
  TRANSLATION_MODE_LABELS,
} from "@/types/translatePdf"

interface TranslatePdfWorkspaceProps {
  onCancel: () => void
}

export function TranslatePdfWorkspace({ onCancel }: TranslatePdfWorkspaceProps) {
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
    sourceLanguage,
    targetLanguage,
    translationMode,
    actions,
  } = useTranslatePdfStore(useShallow((s) => ({
    files: s.files,
    selectedFileId: s.selectedFileId,
    currentResult: s.currentResult,
    isProcessing: s.isProcessing,
    progress: s.progress,
    error: s.error,
    showSettings: s.showSettings,
    showExport: s.showExport,
    sourceLanguage: s.sourceLanguage,
    targetLanguage: s.targetLanguage,
    translationMode: s.translationMode,
    actions: s.actions,
  })))

  const selectedFile = files.find((f) => f.id === selectedFileId) || null
  const hasFile = files.length > 0 && selectedFileId
  const isReady = selectedFile?.status === "loaded"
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
              actions.translate()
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

      <TranslatePdfToolbar onCancel={onCancel} />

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
        <TranslatePdfSidebar />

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
                <Languages className="h-16 w-16 mx-auto mb-4 text-primary/50" />
                <h2 className="text-xl font-semibold mb-2">
                  PDF Translator
                </h2>
                <p className="text-sm text-muted-foreground mb-6">
                  Upload a PDF to translate it into any language with AI-powered
                  context-aware translation.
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
              <TranslatePdfViewer />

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
                  <TranslationViewer />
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
                      <p className="text-lg font-medium">Ready to Translate</p>
                      <p className="text-sm text-muted-foreground mt-1">
                        {selectedFile?.pageCount} pages detected. Click
                        "Translate" or press Ctrl+Enter.
                      </p>
                      <div className="flex flex-wrap justify-center gap-2 mt-4">
                        <Badge variant="secondary">
                          {TRANSLATION_LANGUAGE_LABELS[sourceLanguage === "auto" ? "en" : sourceLanguage]} → {TRANSLATION_LANGUAGE_LABELS[targetLanguage]}
                        </Badge>
                        <Badge variant="outline">
                          {TRANSLATION_MODE_LABELS[translationMode]}
                        </Badge>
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
                        {TRANSLATION_LANGUAGE_LABELS[currentResult.sourceLanguage]} → {TRANSLATION_LANGUAGE_LABELS[currentResult.targetLanguage]}
                      </Badge>
                      <Badge variant="outline" className="text-xs">
                        {TRANSLATION_MODE_LABELS[currentResult.mode]}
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
                          { id: "ai-summarizer", label: "AI Summarizer" },
                          { id: "ai-chat-pdf", label: "AI Chat with PDF" },
                          { id: "pdf-to-markdown", label: "PDF to Markdown" },
                          { id: "compare-pdf", label: "Compare PDF" },
                          { id: "protect-pdf", label: "Protect PDF" },
                          { id: "sign-pdf", label: "Sign PDF" },
                          { id: "compress-pdf", label: "Compress PDF" },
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

      <TranslatePdfSettings
        open={showSettings}
        onOpenChange={actions.setShowSettings}
      />
      <TranslatePdfExport
        open={showExport}
        onOpenChange={actions.setShowExport}
      />
    </div>
  )
}
