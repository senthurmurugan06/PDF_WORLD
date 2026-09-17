// ============================================================
// Word to PDF - Preview Area
// ============================================================

import { useWordToPdfStore } from "@/store/wordToPdfStore"
import { FileText, CheckCircle2, AlertCircle, Download } from "lucide-react"
import { Button } from "@/components/ui/button"

export default function WordPreviewArea() {
  const files = useWordToPdfStore((s) => s.files)

  if (files.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center bg-muted/20">
        <div className="text-center">
          <FileText className="h-16 w-16 mx-auto text-muted-foreground/40 mb-4" />
          <p className="text-sm text-muted-foreground">
            Upload Word documents to preview and convert
          </p>
        </div>
      </div>
    )
  }

  const downloadResult = (file: typeof files[0]) => {
    if (!file.result) return
    const url = URL.createObjectURL(file.result)
    const a = document.createElement("a")
    a.href = url
    a.download = file.name.replace(/\.(doc|docx)$/i, ".pdf")
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="flex-1 overflow-y-auto bg-muted/20 p-6">
      <div className="max-w-2xl mx-auto space-y-4">
        {files.map((file) => (
          <div
            key={file.id}
            className="bg-card rounded-lg border p-4 flex items-center gap-4"
          >
            {/* Icon */}
            <div className="shrink-0">
              {file.status === "completed" ? (
                <CheckCircle2 className="h-10 w-10 text-green-600" />
              ) : file.status === "failed" ? (
                <AlertCircle className="h-10 w-10 text-red-600" />
              ) : (
                <FileText className="h-10 w-10 text-blue-600" />
              )}
            </div>

            {/* Info */}
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium truncate">{file.name}</p>
              <p className="text-xs text-muted-foreground">
                {(file.size / 1024).toFixed(1)} KB
              </p>
              {file.status === "converting" && (
                <div className="mt-2 h-1.5 bg-muted rounded-full overflow-hidden">
                  <div
                    className="h-full bg-blue-600 transition-all"
                    style={{ width: `${file.progress}%` }}
                  />
                </div>
              )}
              {file.status === "completed" && (
                <p className="text-xs text-green-600 mt-1">Ready for download</p>
              )}
              {file.status === "failed" && file.error && (
                <p className="text-xs text-red-600 mt-1">{file.error}</p>
              )}
            </div>

            {/* Download button */}
            {file.status === "completed" && file.result && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => downloadResult(file)}
                className="shrink-0"
              >
                <Download className="h-4 w-4 mr-1" />
                PDF
              </Button>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
