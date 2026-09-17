// ============================================================
// Unlock PDF - Permission Viewer Component
// ============================================================

import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Lock,
  Unlock,
  Printer,
  FileEdit,
  Copy,
  FileOutput,
  MessageSquare,
  FormInput,
  Accessibility,
  BookOpen,
} from "lucide-react"
import type { PermissionFlags } from "@/types/unlockPdf"

interface UnlockPdfPermissionViewerProps {
  permissionFlags: PermissionFlags
  restrictedPermissions: string[]
}

const PERMISSION_CONFIG: {
  key: keyof PermissionFlags
  label: string
  icon: typeof Printer
}[] = [
  { key: "printing", label: "Printing", icon: Printer },
  {
    key: "highQualityPrinting",
    label: "High Quality Printing",
    icon: Printer,
  },
  { key: "editing", label: "Editing", icon: FileEdit },
  { key: "copying", label: "Copy Text", icon: Copy },
  { key: "extracting", label: "Extract Pages", icon: FileOutput },
  { key: "annotations", label: "Annotations", icon: MessageSquare },
  { key: "formFilling", label: "Form Filling", icon: FormInput },
  { key: "accessibility", label: "Accessibility", icon: Accessibility },
  {
    key: "documentAssembly",
    label: "Document Assembly",
    icon: BookOpen,
  },
]

export function UnlockPdfPermissionViewer({
  permissionFlags,
  restrictedPermissions,
}: UnlockPdfPermissionViewerProps) {
  const hasRestrictions = restrictedPermissions.length > 0

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-sm font-semibold flex items-center gap-2">
          <Lock className="h-4 w-4" />
          Permissions
          {hasRestrictions && (
            <Badge variant="destructive" className="ml-auto text-[10px]">
              {restrictedPermissions.length} Restricted
            </Badge>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-2">
          {PERMISSION_CONFIG.map(({ key, label, icon: Icon }) => {
            const allowed = permissionFlags[key]
            return (
              <div key={key} className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Icon className="h-3.5 w-3.5 text-muted-foreground" />
                  <span className="text-xs">{label}</span>
                </div>
                {allowed ? (
                  <Badge
                    variant="outline"
                    className="border-green-500/50 text-green-600 text-[10px]"
                  >
                    <Unlock className="mr-1 h-2.5 w-2.5" />
                    Allowed
                  </Badge>
                ) : (
                  <Badge variant="destructive" className="text-[10px]">
                    <Lock className="mr-1 h-2.5 w-2.5" />
                    Restricted
                  </Badge>
                )}
              </div>
            )
          })}
        </div>
      </CardContent>
    </Card>
  )
}
