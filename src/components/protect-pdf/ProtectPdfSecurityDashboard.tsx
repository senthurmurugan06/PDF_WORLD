// ============================================================
// Protect PDF - Security Dashboard Component
// ============================================================

import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { Shield, Lock, Key } from "lucide-react"
import type {
  PermissionFlags,
  EncryptionAlgorithm,
} from "@/types/protectPdf"
import { PERMISSION_LABELS } from "@/types/protectPdf"

interface ProtectPdfSecurityDashboardProps {
  hasAnyPassword: boolean
  userPasswordStrength: string
  ownerPasswordStrength: string
  permissions: PermissionFlags
  algorithm: EncryptionAlgorithm
  enabledCount: number
  disabledCount: number
}

export function ProtectPdfSecurityDashboard({
  hasAnyPassword,
  userPasswordStrength,
  ownerPasswordStrength,
  permissions,
  algorithm,
  enabledCount,
  disabledCount,
}: ProtectPdfSecurityDashboardProps) {
  const restrictedPerms = Object.entries(permissions)
    .filter(([, v]) => !v)
    .map(([k]) => PERMISSION_LABELS[k as keyof PermissionFlags])

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-sm font-semibold">
          <Shield className="h-4 w-4" />
          Security Overview
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <p className="text-[10px] font-medium uppercase text-muted-foreground">
              Password Status
            </p>
            <Badge
              variant={hasAnyPassword ? "default" : "outline"}
              className={
                hasAnyPassword
                  ? "bg-green-500/10 text-green-600"
                  : ""
              }
            >
              {hasAnyPassword ? (
                <>
                  <Lock className="mr-1 h-3 w-3" />
                  Set
                </>
              ) : (
                "Not Set"
              )}
            </Badge>
          </div>

          <div className="space-y-1">
            <p className="text-[10px] font-medium uppercase text-muted-foreground">
              Encryption
            </p>
            <Badge variant="outline">
              <Key className="mr-1 h-3 w-3" />
              {algorithm.toUpperCase()}
            </Badge>
          </div>
        </div>

        <Separator />

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <p className="text-[10px] font-medium uppercase text-muted-foreground">
              User Password
            </p>
            <p className="text-xs font-medium">
              {userPasswordStrength !== "none"
                ? userPasswordStrength
                : "Not set"}
            </p>
          </div>

          <div className="space-y-1">
            <p className="text-[10px] font-medium uppercase text-muted-foreground">
              Owner Password
            </p>
            <p className="text-xs font-medium">
              {ownerPasswordStrength !== "none"
                ? ownerPasswordStrength
                : "Not set"}
            </p>
          </div>
        </div>

        <Separator />

        <div className="space-y-1">
          <p className="text-[10px] font-medium uppercase text-muted-foreground">
            Permissions
          </p>
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="text-[10px]">
              {enabledCount} allowed
            </Badge>
            {disabledCount > 0 && (
              <Badge variant="destructive" className="text-[10px]">
                {disabledCount} restricted
              </Badge>
            )}
          </div>
          {restrictedPerms.length > 0 && (
            <div className="mt-1 flex flex-wrap gap-1">
              {restrictedPerms.slice(0, 3).map((perm) => (
                <Badge
                  key={perm}
                  variant="outline"
                  className="border-amber-500/50 text-[9px] text-amber-600"
                >
                  {perm}
                </Badge>
              ))}
              {restrictedPerms.length > 3 && (
                <Badge variant="outline" className="text-[9px]">
                  +{restrictedPerms.length - 3} more
                </Badge>
              )}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
