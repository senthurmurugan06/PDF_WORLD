// ============================================================
// Organize PDF - Progress Component
// ============================================================

import { useOrganizePdfStore } from "@/store/organizePdfStore"

export function OrganizePdfProgress() {
  const isProcessing = useOrganizePdfStore((s) => s.isProcessing)
  const totalProgress = useOrganizePdfStore((s) => s.totalProgress)
  const currentMessage = useOrganizePdfStore((s) => s.currentMessage)

  if (!isProcessing) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="bg-background rounded-lg shadow-lg p-6 w-[500px] max-h-[80vh] flex flex-col">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-medium">Saving Document</h3>
          <div className="animate-spin text-primary">⏳</div>
        </div>

        <div className="space-y-4">
          <div className="text-sm text-muted-foreground">
            {currentMessage || "Preparing..."}
          </div>

          <div className="w-full bg-muted rounded-full h-2.5">
            <div
              className="bg-primary h-2.5 rounded-full transition-all duration-300"
              style={{ width: `${totalProgress}%` }}
            />
          </div>

          <div className="text-xs text-muted-foreground text-right">
            {Math.round(totalProgress)}%
          </div>
        </div>
      </div>
    </div>
  )
}
