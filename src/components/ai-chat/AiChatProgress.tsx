// ============================================================
// AI Chat - Progress Indicator
// ============================================================

import { Loader2, CheckCircle2, AlertCircle } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { useAiChat } from "@/hooks/useAiChat";

export function AiChatProgress() {
  const { status, progress, error } = useAiChat();

  const isProcessing = status === "loading" || status === "extracting" || status === "chunking" || status === "ocr-running" || status === "ocr-detecting";

  if (!isProcessing && status !== "ready" && status !== "error") {
    return null;
  }

  const percent = progress
    ? Math.round((progress.current / progress.total) * 100)
    : status === "ready"
      ? 100
      : 0;

  return (
    <div className="px-4 py-2 border-t bg-background/80 backdrop-blur">
      <div className="flex items-center gap-3">
        {status === "ready" ? (
          <CheckCircle2 className="w-4 h-4 text-green-500" />
        ) : status === "error" ? (
          <AlertCircle className="w-4 h-4 text-destructive" />
        ) : (
          <Loader2 className="w-4 h-4 animate-spin text-primary" />
        )}
        <div className="flex-1 min-w-0">
          <div className="text-xs font-medium truncate">
            {progress?.message || (status === "ready" ? "Ready for questions" : error || "")}
          </div>
          {isProcessing && <Progress value={percent} className="h-1 mt-1" />}
        </div>
        {(isProcessing || status === "ready") && (
          <span className="text-xs text-muted-foreground tabular-nums">
            {percent}%
          </span>
        )}
      </div>
    </div>
  );
}
