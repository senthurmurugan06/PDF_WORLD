// ============================================================
// Compare PDF - Progress Overlay Component
// ============================================================

import { Button } from "@/components/ui/button"
import { X, Loader2 } from "lucide-react"

interface ProgressOverlayProps {
  progress: number
  message: string
  onCancel?: () => void
}

export function ProgressOverlay({ progress, message, onCancel }: ProgressOverlayProps) {
  return (
    <div className="absolute inset-0 z-50 bg-background/80 flex items-center justify-center backdrop-blur-sm">
      <div className="bg-card border border-border rounded-xl p-8 shadow-xl max-w-sm w-full text-center space-y-4">
        <Loader2 className="h-10 w-10 animate-spin text-primary mx-auto" />
        <div>
          <p className="text-sm font-medium">{message}</p>
          <p className="text-xs text-muted-foreground mt-1">{Math.round(progress)}% complete</p>
        </div>
        <div className="relative h-2 bg-muted rounded-full overflow-hidden">
          <div
            className="absolute inset-y-0 left-0 bg-primary rounded-full transition-all duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>
        {onCancel && (
          <Button variant="outline" size="sm" onClick={onCancel}>
            <X className="h-4 w-4 mr-1" />
            Cancel
          </Button>
        )}
      </div>
    </div>
  )
}
