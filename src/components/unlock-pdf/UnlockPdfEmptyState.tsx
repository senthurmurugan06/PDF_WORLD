// ============================================================
// Unlock PDF - Empty State Component
// ============================================================

import { Button } from "@/components/ui/button"
import { Upload, Shield, Lock, FileText } from "lucide-react"

interface UnlockPdfEmptyStateProps {
  onUpload: () => void
}

export function UnlockPdfEmptyState({ onUpload }: UnlockPdfEmptyStateProps) {
  return (
    <div className="flex flex-1 items-center justify-center bg-muted/20">
      <div className="mx-auto max-w-md text-center">
        <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-primary/10">
          <Lock className="h-10 w-10 text-primary" />
        </div>

        <h2 className="mb-2 text-xl font-semibold">Unlock PDF</h2>
        <p className="mb-6 text-sm text-muted-foreground">
          Remove password protection and permission restrictions from your PDF
          files. All processing happens locally in your browser.
        </p>

        <div className="mb-6 grid grid-cols-3 gap-4">
          <div className="flex flex-col items-center gap-2 rounded-lg border p-3">
            <Shield className="h-5 w-5 text-muted-foreground" />
            <span className="text-xs text-muted-foreground">Secure</span>
          </div>
          <div className="flex flex-col items-center gap-2 rounded-lg border p-3">
            <FileText className="h-5 w-5 text-muted-foreground" />
            <span className="text-xs text-muted-foreground">Client-Side</span>
          </div>
          <div className="flex flex-col items-center gap-2 rounded-lg border p-3">
            <Lock className="h-5 w-5 text-muted-foreground" />
            <span className="text-xs text-muted-foreground">Private</span>
          </div>
        </div>

        <Button size="lg" onClick={onUpload}>
          <Upload className="mr-2 h-4 w-4" />
          Upload PDF
        </Button>

        <p className="mt-3 text-xs text-muted-foreground">
          Drag & drop PDF files here, or click to browse
        </p>
      </div>
    </div>
  )
}
