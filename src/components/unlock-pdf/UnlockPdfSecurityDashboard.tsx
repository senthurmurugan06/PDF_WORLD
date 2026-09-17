// ============================================================
// Unlock PDF - Security Dashboard Component
// ============================================================

import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import {
  Shield,
  Lock,
  Unlock,
  FileCheck,
  AlertTriangle,
  Key,
  Fingerprint,
} from "lucide-react"
import type {
  SecurityInfo,
  DigitalSignatureStatus,
  EncryptionAlgorithm,
  EncryptionStrength,
} from "@/types/unlockPdf"

interface UnlockPdfSecurityDashboardProps {
  securityInfo: SecurityInfo | null
  securityLevel: string
}

function getSignatureBadge(status: DigitalSignatureStatus) {
  switch (status) {
    case "valid":
      return (
        <Badge className="bg-green-500/10 text-green-600">
          <FileCheck className="mr-1 h-3 w-3" />
          Valid
        </Badge>
      )
    case "certified":
      return (
        <Badge className="bg-green-500/10 text-green-600">
          <FileCheck className="mr-1 h-3 w-3" />
          Certified
        </Badge>
      )
    case "signed":
      return (
        <Badge variant="outline" className="border-blue-500 text-blue-600">
          <Fingerprint className="mr-1 h-3 w-3" />
          Signed
        </Badge>
      )
    case "invalid":
    case "expired":
      return (
        <Badge variant="destructive">
          <AlertTriangle className="mr-1 h-3 w-3" />
          {status === "expired" ? "Expired" : "Invalid"}
        </Badge>
      )
    default:
      return (
        <Badge variant="secondary">
          <Unlock className="mr-1 h-3 w-3" />
          Unsigned
        </Badge>
      )
  }
}

function getAlgorithmBadge(algorithm: EncryptionAlgorithm) {
  if (algorithm === "none") {
    return <Badge variant="secondary">None</Badge>
  }
  if (algorithm.includes("AES-256")) {
    return (
      <Badge className="bg-green-500/10 text-green-600">
        <Key className="mr-1 h-3 w-3" />
        {algorithm}
      </Badge>
    )
  }
  if (algorithm.includes("AES")) {
    return (
      <Badge variant="outline" className="border-blue-500 text-blue-600">
        <Key className="mr-1 h-3 w-3" />
        {algorithm}
      </Badge>
    )
  }
  return (
    <Badge variant="destructive">
      <AlertTriangle className="mr-1 h-3 w-3" />
      {algorithm}
    </Badge>
  )
}

function getStrengthBadge(strength: EncryptionStrength) {
  switch (strength) {
    case "very-strong":
      return (
        <Badge className="bg-green-500/10 text-green-600">
          Very Strong
        </Badge>
      )
    case "strong":
      return (
        <Badge variant="outline" className="border-blue-500 text-blue-600">
          Strong
        </Badge>
      )
    case "medium":
      return (
        <Badge variant="outline" className="border-amber-500 text-amber-600">
          Medium
        </Badge>
      )
    case "weak":
      return <Badge variant="destructive">Weak</Badge>
    default:
      return <Badge variant="secondary">None</Badge>
  }
}

export function UnlockPdfSecurityDashboard({
  securityInfo,
  securityLevel,
}: UnlockPdfSecurityDashboardProps) {
  if (!securityInfo) {
    return (
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-semibold flex items-center gap-2">
            <Shield className="h-4 w-4" />
            Security Dashboard
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-xs text-muted-foreground">
            Select a file to view security information
          </p>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-sm font-semibold flex items-center gap-2">
          <Shield className="h-4 w-4" />
          Security Dashboard
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <p className="text-[10px] font-medium uppercase text-muted-foreground">
              Security Status
            </p>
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
                <Lock className="mr-1 h-3 w-3" />
              )}
              {securityLevel === "permission" && (
                <AlertTriangle className="mr-1 h-3 w-3" />
              )}
              {securityLevel === "encrypted"
                ? "Encrypted"
                : securityLevel === "permission"
                ? "Restricted"
                : "Unprotected"}
            </Badge>
          </div>

          <div className="space-y-1">
            <p className="text-[10px] font-medium uppercase text-muted-foreground">
              Signature
            </p>
            {getSignatureBadge(securityInfo.signatureStatus)}
          </div>
        </div>

        <Separator />

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <p className="text-[10px] font-medium uppercase text-muted-foreground">
              Algorithm
            </p>
            {getAlgorithmBadge(securityInfo.algorithm)}
          </div>

          <div className="space-y-1">
            <p className="text-[10px] font-medium uppercase text-muted-foreground">
              Strength
            </p>
            {getStrengthBadge(securityInfo.strength)}
          </div>
        </div>

        <Separator />

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <p className="text-[10px] font-medium uppercase text-muted-foreground">
              PDF Version
            </p>
            <p className="text-xs font-medium">{securityInfo.pdfVersion}</p>
          </div>

          <div className="space-y-1">
            <p className="text-[10px] font-medium uppercase text-muted-foreground">
              Security Handler
            </p>
            <p className="text-xs font-medium">
              {securityInfo.securityHandler}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <p className="text-[10px] font-medium uppercase text-muted-foreground">
              User Password
            </p>
            <p className="text-xs font-medium">
              {securityInfo.hasUserPassword ? (
                <span className="text-amber-500">Set</span>
              ) : (
                <span className="text-green-500">None</span>
              )}
            </p>
          </div>

          <div className="space-y-1">
            <p className="text-[10px] font-medium uppercase text-muted-foreground">
              Owner Password
            </p>
            <p className="text-xs font-medium">
              {securityInfo.hasOwnerPassword ? (
                <span className="text-amber-500">Set</span>
              ) : (
                <span className="text-green-500">None</span>
              )}
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
