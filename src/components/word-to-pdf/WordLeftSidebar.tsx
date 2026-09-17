// ============================================================
// Word to PDF - Left Sidebar (File List)
// ============================================================

import { useWordToPdfStore } from "@/store/wordToPdfStore"
import { Button } from "@/components/ui/button"
import { FileText, X, CheckCircle2, AlertCircle, Loader2 } from "lucide-react"

export default function WordLeftSidebar() {
  const files = useWordToPdfStore((s) => s.files)
  const removeFile = useWordToPdfStore((s) => s.actions.removeFile)

  if (files.length === 0) {
    return (
      <div className="w-64 border-r bg-card p-4 flex items-center justify-center">
        <p className="text-sm text-muted-foreground text-center">
          No files added yet.
          <br />
          Click "Add Files" to get started.
        </p>
      </div>
    )
  }

  return (
    <div className="w-64 border-r bg-card flex flex-col">
      <div className="p-3 border-b">
        <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
          Files ({files.length})
        </span>
      </div>
      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        {files.map((file) => (
          <div
            key={file.id}
            className="flex items-center gap-2 p-2 rounded-md bg-muted/50 group"
          >
            {/* Status icon */}
            <div className="shrink-0">
              {file.status === "pending" && (
                <FileText className="h-4 w-4 text-muted-foreground" />
              )}
              {file.status === "converting" && (
                <Loader2 className="h-4 w-4 text-blue-600 animate-spin" />
              )}
              {file.status === "completed" && (
                <CheckCircle2 className="h-4 w-4 text-green-600" />
              )}
              {file.status === "failed" && (
                <AlertCircle className="h-4 w-4 text-red-600" />
              )}
            </div>

            {/* File info */}
            <div className="flex-1 min-w-0">
              <p className="text-xs font-medium truncate">{file.name}</p>
              <p className="text-[10px] text-muted-foreground">
                {(file.size / 1024).toFixed(1)} KB
                {file.status === "completed" && " • Done"}
                {file.status === "failed" && file.error && ` • ${file.error}`}
              </p>
            </div>

            {/* Remove */}
            <Button
              variant="ghost"
              size="icon"
              className="h-6 w-6 opacity-0 group-hover:opacity-100 shrink-0"
              onClick={() => removeFile(file.id)}
            >
              <X className="h-3 w-3" />
            </Button>
          </div>
        ))}
      </div>
    </div>
  )
}
