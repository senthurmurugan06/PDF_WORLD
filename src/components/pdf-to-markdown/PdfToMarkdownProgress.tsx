// ============================================================
// PDF to Markdown - Progress Indicator
// ============================================================

import { Loader2, CheckCircle2, AlertCircle } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { usePdfToMarkdown } from "@/hooks/usePdfToMarkdown";

export function PdfToMarkdownProgress() {
  const { status, progress, error, isConverting } = usePdfToMarkdown();

  if (!isConverting && status !== "completed" && status !== "error") {
    return null;
  }

  const percent = progress
    ? Math.round((progress.current / progress.total) * 100)
    : status === "completed"
      ? 100
      : 0;

  return (
    <div className="px-4 py-3 border-t bg-background/80 backdrop-blur">
      <div className="flex items-center gap-3">
        {status === "completed" ? (
          <CheckCircle2 className="w-4 h-4 text-green-500" />
        ) : status === "error" ? (
          <AlertCircle className="w-4 h-4 text-destructive" />
        ) : (
          <Loader2 className="w-4 h-4 animate-spin text-primary" />
        )}
        <div className="flex-1 min-w-0">
          <div className="text-sm font-medium truncate">
            {progress?.message || (status === "completed" ? "Conversion complete" : error || "")}
          </div>
          {(isConverting || status === "completed") && (
            <Progress value={percent} className="h-1.5 mt-1" />
          )}
        </div>
        <span className="text-xs text-muted-foreground tabular-nums">
          {percent}%
        </span>
      </div>
    </div>
  );
}
