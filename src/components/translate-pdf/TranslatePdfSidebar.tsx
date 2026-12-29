// ============================================================
// Translate PDF - Sidebar Component
// ============================================================

import { useCallback } from "react"
import { useShallow } from "zustand/react/shallow"
import { useTranslatePdfStore } from "@/store/translatePdfStore"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Button } from "@/components/ui/button"
import {
  FileText,
  X,
  Trash2,
  RotateCcw,
  AlertCircle,
  CheckCircle2,
  Loader2,
  History,
} from "lucide-react"
import {
  TRANSLATION_LANGUAGE_LABELS,
} from "@/types/translatePdf"

export function TranslatePdfSidebar() {
  const { files, selectedFileId, history, actions } = useTranslatePdfStore(
    useShallow((s) => ({
      files: s.files,
      selectedFileId: s.selectedFileId,
      history: s.history,
      actions: s.actions,
    }))
  )

  const handleSelectFile = useCallback(
    (id: string) => {
      actions.selectFile(id)
    },
    [actions]
  )

  const handleRemoveFile = useCallback(
    (id: string) => {
      actions.removeFile(id)
    },
    [actions]
  )

  const handleRetry = useCallback(
    (id: string) => {
      actions.retryExtraction(id)
    },
    [actions]
  )

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "loading":
      case "extracting":
        return <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-500" />
      case "loaded":
        return <CheckCircle2 className="h-3.5 w-3.5 text-green-500" />
      case "error":
        return <AlertCircle className="h-3.5 w-3.5 text-destructive" />
      default:
        return <FileText className="h-3.5 w-3.5 text-muted-foreground" />
    }
  }

  return (
    <div className="w-56 border-r border-border hidden lg:flex flex-col bg-card">
      <div className="flex items-center justify-between px-3 py-2 border-b border-border">
        <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
          Documents
        </span>
        {files.length > 0 && (
          <Button
            variant="ghost"
            size="sm"
            className="h-5 w-5 p-0"
            onClick={actions.clearFiles}
          >
            <Trash2 className="h-3 w-3" />
          </Button>
        )}
      </div>

      <ScrollArea className="flex-1">
        <div className="p-2 space-y-1">
          {files.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <FileText className="h-8 w-8 mx-auto mb-2 opacity-50" />
              <p className="text-xs">No documents</p>
              <p className="text-xs">Upload a PDF to start</p>
            </div>
          ) : (
            files.map((file) => (
              <div
                key={file.id}
                className={`group flex items-center gap-2 px-2 py-1.5 rounded-md cursor-pointer transition-colors ${
                  selectedFileId === file.id
                    ? "bg-primary/10 text-primary"
                    : "hover:bg-muted"
                }`}
                onClick={() => handleSelectFile(file.id)}
              >
                {getStatusIcon(file.status)}
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium truncate">{file.name}</p>
                  <p className="text-[10px] text-muted-foreground">
                    {file.pageCount > 0 ? `${file.pageCount} pages` : file.status}
                  </p>
                </div>
                <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100">
                  {file.status === "error" && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-4 w-4 p-0"
                      onClick={(e) => {
                        e.stopPropagation()
                        handleRetry(file.id)
                      }}
                    >
                      <RotateCcw className="h-2.5 w-2.5" />
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-4 w-4 p-0"
                    onClick={(e) => {
                      e.stopPropagation()
                      handleRemoveFile(file.id)
                    }}
                  >
                    <X className="h-2.5 w-2.5" />
                  </Button>
                </div>
              </div>
            ))
          )}
        </div>
      </ScrollArea>

      {history.length > 0 && (
        <>
          <div className="flex items-center justify-between px-3 py-2 border-t border-border">
            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
              History
            </span>
            <Button
              variant="ghost"
              size="sm"
              className="h-5 w-5 p-0"
              onClick={actions.clearHistory}
            >
              <Trash2 className="h-3 w-3" />
            </Button>
          </div>
          <ScrollArea className="max-h-48">
            <div className="p-2 space-y-1">
              {history.slice(0, 10).map((entry) => (
                <div
                  key={entry.id}
                  className="flex items-center gap-2 px-2 py-1 rounded-md hover:bg-muted cursor-pointer"
                >
                  <History className="h-3 w-3 text-muted-foreground" />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs truncate">{entry.documentName}</p>
                    <p className="text-[10px] text-muted-foreground">
                      {TRANSLATION_LANGUAGE_LABELS[entry.sourceLanguage]} → {TRANSLATION_LANGUAGE_LABELS[entry.targetLanguage]}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </ScrollArea>
        </>
      )}
    </div>
  )
}
