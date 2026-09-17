// ============================================================
// AI Summarizer - Summary Viewer Component
// Displays generated summary with formatting
// ============================================================

import { useMemo } from "react"
import { useShallow } from "zustand/react/shallow"
import { useAiSummarizerStore } from "@/store/aiSummarizerStore"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Badge } from "@/components/ui/badge"
import { FileText, Clock, Zap, Hash } from "lucide-react"

export function AiSummaryViewer() {
  const { currentResult, progress, isProcessing } = useAiSummarizerStore(useShallow((s) => ({
    currentResult: s.currentResult,
    progress: s.progress,
    isProcessing: s.isProcessing,
  })))

  const formattedContent = useMemo(() => {
    if (!currentResult) return ""
    return currentResult.content
  }, [currentResult])

  if (isProcessing && progress.status !== "completed") {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center">
          <div className="relative">
            <div className="h-16 w-16 border-4 border-primary/20 border-t-primary rounded-full animate-spin mx-auto" />
            <Zap className="h-6 w-6 text-primary absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2" />
          </div>
          <p className="text-sm text-muted-foreground mt-4">{progress.message}</p>
          <div className="w-48 h-1.5 bg-muted rounded-full mt-3 overflow-hidden">
            <div
              className="h-full bg-primary transition-all duration-300"
              style={{ width: `${progress.progress}%` }}
            />
          </div>
        </div>
      </div>
    )
  }

  if (!currentResult) {
    return (
      <div className="flex-1 flex items-center justify-center text-muted-foreground">
        <div className="text-center max-w-sm">
          <FileText className="h-12 w-12 mx-auto mb-4 opacity-50" />
          <p className="text-lg font-medium">No Summary Yet</p>
          <p className="text-sm mt-1">
            Upload a PDF and click "Generate Summary" to create an AI-powered summary
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex-1 flex flex-col min-h-0">
      <div className="flex items-center gap-2 px-4 py-2 border-b border-border">
        <Badge variant="secondary" className="text-xs">
          {currentResult.type}
        </Badge>
        <Badge variant="outline" className="text-xs">
          {currentResult.length}
        </Badge>
        <div className="ml-auto flex items-center gap-3 text-xs text-muted-foreground">
          <span className="flex items-center gap-1">
            <Clock className="h-3 w-3" />
            {currentResult.duration.toFixed(1)}s
          </span>
          <span className="flex items-center gap-1">
            <Zap className="h-3 w-3" />
            {currentResult.tokensUsed} tokens
          </span>
          <span className="flex items-center gap-1">
            <Hash className="h-3 w-3" />
            {currentResult.chunksProcessed} chunks
          </span>
        </div>
      </div>

      <ScrollArea className="flex-1 px-4 py-3">
        <div className="prose prose-sm dark:prose-invert max-w-none">
          {formattedContent.split("\n").map((line, i) => {
            if (line.startsWith("# ")) {
              return <h1 key={i} className="text-xl font-bold mt-6 mb-3">{line.slice(2)}</h1>
            }
            if (line.startsWith("## ")) {
              return <h2 key={i} className="text-lg font-semibold mt-5 mb-2">{line.slice(3)}</h2>
            }
            if (line.startsWith("### ")) {
              return <h3 key={i} className="text-base font-medium mt-4 mb-2">{line.slice(4)}</h3>
            }
            if (line.startsWith("- ") || line.startsWith("• ")) {
              return (
                <li key={i} className="ml-4 text-sm leading-relaxed">
                  {line.slice(2)}
                </li>
              )
            }
            if (line.match(/^\d+\.\s/)) {
              return (
                <li key={i} className="ml-4 list-decimal text-sm leading-relaxed">
                  {line.replace(/^\d+\.\s/, "")}
                </li>
              )
            }
            if (line.startsWith("|")) {
              return (
                <div key={i} className="font-mono text-xs bg-muted px-2 py-1 rounded my-1">
                  {line}
                </div>
              )
            }
            if (line.trim() === "") {
              return <div key={i} className="h-2" />
            }
            return (
              <p key={i} className="text-sm leading-relaxed mb-1">
                {line}
              </p>
            )
          })}
        </div>
      </ScrollArea>

      {currentResult.smartExtraction && (
        <div className="border-t border-border px-4 py-3">
          <div className="flex flex-wrap gap-1.5">
            {currentResult.smartExtraction.keywords.slice(0, 8).map((kw, i) => (
              <span
                key={i}
                className="inline-block bg-primary/10 text-primary text-xs px-2 py-0.5 rounded-full"
              >
                {kw}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
