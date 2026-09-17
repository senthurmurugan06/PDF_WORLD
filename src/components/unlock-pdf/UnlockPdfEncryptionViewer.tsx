// ============================================================
// Unlock PDF - Encryption Viewer Component
// ============================================================

import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Key,
  Shield,
  AlertTriangle,
  CheckCircle,
} from "lucide-react"
import type {
  EncryptionAlgorithm,
  EncryptionStrength,
} from "@/types/unlockPdf"

interface UnlockPdfEncryptionViewerProps {
  algorithm: EncryptionAlgorithm
  strength: EncryptionStrength
  pdfVersion: string
  securityHandler: string
}

function getStrengthInfo(strength: EncryptionStrength) {
  switch (strength) {
    case "very-strong":
      return {
        label: "Very Strong",
        color: "text-green-500",
        bgColor: "bg-green-500/10",
        icon: Shield,
      }
    case "strong":
      return {
        label: "Strong",
        color: "text-blue-500",
        bgColor: "bg-blue-500/10",
        icon: Shield,
      }
    case "medium":
      return {
        label: "Medium",
        color: "text-amber-500",
        bgColor: "bg-amber-500/10",
        icon: AlertTriangle,
      }
    case "weak":
      return {
        label: "Weak",
        color: "text-red-500",
        bgColor: "bg-red-500/10",
        icon: AlertTriangle,
      }
    default:
      return {
        label: "None",
        color: "text-muted-foreground",
        bgColor: "bg-muted",
        icon: CheckCircle,
      }
  }
}

export function UnlockPdfEncryptionViewer({
  algorithm,
  strength,
  pdfVersion,
  securityHandler,
}: UnlockPdfEncryptionViewerProps) {
  const strengthInfo = getStrengthInfo(strength)
  const StrengthIcon = strengthInfo.icon

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-sm font-semibold flex items-center gap-2">
          <Key className="h-4 w-4" />
          Encryption
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center gap-3">
          <div
            className={`flex h-10 w-10 items-center justify-center rounded-lg ${strengthInfo.bgColor}`}
          >
            <StrengthIcon className={`h-5 w-5 ${strengthInfo.color}`} />
          </div>
          <div>
            <p className={`text-sm font-semibold ${strengthInfo.color}`}>
              {strengthInfo.label}
            </p>
            <p className="text-xs text-muted-foreground">
              {algorithm === "none" ? "No encryption" : algorithm}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <p className="text-[10px] font-medium uppercase text-muted-foreground">
              Algorithm
            </p>
            <p className="text-xs font-medium">{algorithm}</p>
          </div>
          <div className="space-y-1">
            <p className="text-[10px] font-medium uppercase text-muted-foreground">
              Handler
            </p>
            <p className="text-xs font-medium">{securityHandler}</p>
          </div>
          <div className="space-y-1">
            <p className="text-[10px] font-medium uppercase text-muted-foreground">
              PDF Version
            </p>
            <p className="text-xs font-medium">{pdfVersion}</p>
          </div>
          <div className="space-y-1">
            <p className="text-[10px] font-medium uppercase text-muted-foreground">
              Strength
            </p>
            <Badge
              variant={strength === "none" ? "secondary" : "outline"}
              className={strengthInfo.color}
            >
              {strengthInfo.label}
            </Badge>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
