// ============================================================
// Protect PDF - Sidebar Component
// ============================================================

import { ScrollArea } from "@/components/ui/scroll-area"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  FileText,
  CheckCircle,
  XCircle,
  Trash2,
} from "lucide-react"
import type { PdfFileInfo } from "@/types/protectPdf"

interface ProtectPdfSidebarProps {
  isVisible: boolean
  files: readonly PdfFileInfo[]
  selectedFileId: string | null
  onSelectFile: (id: string | null) => void
  onRemoveFile: (id: string) => void
}

function getStatusIcon(status: PdfFileInfo["status"]) {
  switch (status) {
    case "completed":
      return <CheckCircle className="h-3 w-3 text-green-500" />
    case "error":
      return <XCircle className="h-3 w-3 text-red-500" />
    case "encrypting":
      return (
        <div className="h-3 w-3 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      )
    default:
      return <FileText className="h-3 w-3 text-muted-foreground" />
  }
}

function getStatusBadge(status: PdfFileInfo["status"]) {
  switch (status) {
    case "completed":
      return (
        <Badge variant="default" className="bg-green-500/10 text-green-600 text-[10px] px-1.5 py-0">
          Protected
        </Badge>
      )
    case "error":
      return (
        <Badge variant="destructive" className="text-[10px] px-1.5 py-0">
          Error
        </Badge>
      )
    case "encrypting":
      return (
        <Badge variant="outline" className="text-[10px] px-1.5 py-0">
          Encrypting
        </Badge>
      )
    default:
      return null
  }
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function ProtectPdfSidebar({
  isVisible,
  files,
  selectedFileId,
  onSelectFile,
  onRemoveFile,
}: ProtectPdfSidebarProps) {
  if (!isVisible) return null

  return (
    <div className="flex h-full w-72 flex-col border-r border-border bg-background">
      <div className="border-b border-border px-4 py-3">
        <h3 className="text-sm font-semibold">Files</h3>
        <p className="text-xs text-muted-foreground">
          {files.length} file{files.length !== 1 ? "s" : ""} loaded
        </p>
      </div>

      <ScrollArea className="flex-1">
        <div className="p-2">
          {files.map((file) => (
            <div
              key={file.id}
              className={`group flex cursor-pointer items-start gap-3 rounded-md border p-3 transition-colors ${
                selectedFileId === file.id
                  ? "border-primary bg-primary/5"
                  : "border-transparent hover:bg-muted"
              }`}
              onClick={() => onSelectFile(file.id)}
            >
              <div className="mt-0.5">{getStatusIcon(file.status)}</div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="truncate text-sm font-medium">
                    {file.name}
                  </p>
                  {getStatusBadge(file.status)}
                </div>
                <p className="text-xs text-muted-foreground">
                  {formatFileSize(file.size)} &middot;{" "}
                  {file.pageCount} page{file.pageCount !== 1 ? "s" : ""}
                </p>
                {file.error && (
                  <p className="mt-1 text-[10px] text-red-500">
                    {file.error}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6"
                  onClick={(e) => {
                    e.stopPropagation()
                    onRemoveFile(file.id)
                  }}
                >
                  <Trash2 className="h-3 w-3" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      </ScrollArea>

      <div className="border-t border-border p-4">
        <h4 className="mb-2 text-xs font-semibold uppercase text-muted-foreground">
          Quick Info
        </h4>
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="text-muted-foreground">Total Files</span>
            <span className="font-medium">{files.length}</span>
          </div>
          <div className="flex items-center justify-between text-xs">
            <span className="text-muted-foreground">Completed</span>
            <span className="font-medium">
              {files.filter((f) => f.status === "completed").length}
            </span>
          </div>
          <div className="flex items-center justify-between text-xs">
            <span className="text-muted-foreground">Total Pages</span>
            <span className="font-medium">
              {files.reduce((sum, f) => sum + f.pageCount, 0)}
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}
