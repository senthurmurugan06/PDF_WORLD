// ============================================================
// Word to PDF - Conversion Progress Bar
// ============================================================

import { useWordToPdfStore } from "@/store/wordToPdfStore"

export default function WordConversionProgress() {
  const isConverting = useWordToPdfStore((s) => s.isConverting)
  const totalProgress = useWordToPdfStore((s) => s.totalProgress)
  const currentMessage = useWordToPdfStore((s) => s.currentMessage)

  if (!isConverting && !currentMessage) return null

  return (
    <div className="border-t bg-card px-4 py-2">
      <div className="flex items-center gap-3">
        {isConverting && (
          <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
            <div
              className="h-full bg-blue-600 transition-all duration-300"
              style={{ width: `${totalProgress}%` }}
            />
          </div>
        )}
        <span className="text-xs text-muted-foreground shrink-0">
          {currentMessage}
          {isConverting && ` ${totalProgress}%`}
        </span>
      </div>
    </div>
  )
}
