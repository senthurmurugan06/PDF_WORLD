// ============================================================
// Unlock PDF - Sidebar Component
// ============================================================

import { ScrollArea } from "@/components/ui/scroll-area"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  FileText,
  Shield,
  Lock,
  Unlock,
  AlertTriangle,
  CheckCircle,
  XCircle,
  Trash2,
} from "lucide-react"
import type { PdfFileInfo } from "@/types/unlockPdf"

interface UnlockPdfSidebarProps {
  isVisible: boolean
  files: readonly PdfFileInfo[]
  selectedFileId: string | null
  onSelectFile: (id: string | null) => void
  onRemoveFile: (id: string) => void
  onOpenPassword: (id: string) => void
  securityLevel: string
  hasRestrictions: boolean
  restrictedPermissions: string[]
  algorithm: string
  strength: string
}

function getStatusIcon(status: PdfFileInfo["status"]) {
  switch (status) {
    case "completed":
      return <CheckCircle className="h-3 w-3 text-green-500" />
    case "error":
      return <XCircle className="h-3 w-3 text-red-500" />
    case "unlocking":
    case "analyzing":
    case "validating":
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
          Unlocked
        </Badge>
      )
    case "error":
      return (
        <Badge variant="destructive" className="text-[10px] px-1.5 py-0">
          Error
        </Badge>
      )
    case "awaitingPassword":
      return (
        <Badge variant="outline" className="text-[10px] px-1.5 py-0 border-amber-500 text-amber-600">
          Password
        </Badge>
      )
    case "unlocking":
      return (
        <Badge variant="outline" className="text-[10px] px-1.5 py-0">
          Unlocking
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

export function UnlockPdfSidebar({
  isVisible,
  files,
  selectedFileId,
  onSelectFile,
  onRemoveFile,
  onOpenPassword,
  securityLevel,
  hasRestrictions,
  restrictedPermissions,
  algorithm,
  strength,
}: UnlockPdfSidebarProps) {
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
                {file.securityInfo && (
                  <div className="mt-1 flex items-center gap-1">
                    {file.securityInfo.hasUserPassword ? (
                      <Lock className="h-2.5 w-2.5 text-amber-500" />
                    ) : (
                      <Unlock className="h-2.5 w-2.5 text-green-500" />
                    )}
                    <span className="text-[10px] text-muted-foreground">
                      {algorithm !== "none" ? algorithm : "No encryption"}
                    </span>
                  </div>
                )}
                {file.error && (
                  <p className="mt-1 text-[10px] text-red-500">
                    {file.error}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                {file.status === "awaitingPassword" && (
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-6 w-6"
                    onClick={(e) => {
                      e.stopPropagation()
                      onOpenPassword(file.id)
                    }}
                  >
                    <Lock className="h-3 w-3" />
                  </Button>
                )}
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
          Security Summary
        </h4>
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="text-muted-foreground">Security Level</span>
            <Badge
              variant={
                securityLevel === "encrypted"
                  ? "destructive"
                  : securityLevel === "permission"
                  ? "outline"
                  : "default"
              }
              className={
                securityLevel === "none"
                  ? "bg-green-500/10 text-green-600"
                  : ""
              }
            >
              {securityLevel === "encrypted" && (
                <Shield className="mr-1 h-2.5 w-2.5" />
              )}
              {securityLevel === "permission" && (
                <AlertTriangle className="mr-1 h-2.5 w-2.5" />
              )}
              {securityLevel.charAt(0).toUpperCase() + securityLevel.slice(1)}
            </Badge>
          </div>
          <div className="flex items-center justify-between text-xs">
            <span className="text-muted-foreground">Encryption</span>
            <span className="font-medium">{algorithm}</span>
          </div>
          <div className="flex items-center justify-between text-xs">
            <span className="text-muted-foreground">Strength</span>
            <span className="font-medium">{strength}</span>
          </div>
          {hasRestrictions && (
            <div className="mt-2">
              <p className="mb-1 text-[10px] font-medium text-muted-foreground">
                Restricted:
              </p>
              <div className="flex flex-wrap gap-1">
                {restrictedPermissions.map((perm) => (
                  <Badge
                    key={perm}
                    variant="outline"
                    className="text-[9px] px-1 py-0 border-amber-500/50 text-amber-600"
                  >
                    {perm}
                  </Badge>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
