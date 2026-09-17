// ============================================================
// Protect PDF - Encryption Panel Component
// ============================================================

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Badge } from "@/components/ui/badge"
import { Key, Shield, CheckCircle } from "lucide-react"
import type { EncryptionAlgorithm } from "@/types/protectPdf"
import { ENCRYPTION_ALGORITHMS } from "@/types/protectPdf"

interface ProtectPdfEncryptionPanelProps {
  algorithm: EncryptionAlgorithm
  compatibilityMode: boolean
  onSetAlgorithm: (algorithm: EncryptionAlgorithm) => void
  onSetCompatibilityMode: (enabled: boolean) => void
}

export function ProtectPdfEncryptionPanel({
  algorithm,
  compatibilityMode,
  onSetAlgorithm,
  onSetCompatibilityMode,
}: ProtectPdfEncryptionPanelProps) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-sm font-semibold">
          <Key className="h-4 w-4" />
          Encryption Settings
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <Label className="text-xs font-semibold uppercase text-muted-foreground">
            Encryption Algorithm
          </Label>
          <div className="space-y-2">
            {ENCRYPTION_ALGORITHMS.map((algo) => (
              <div
                key={algo.value}
                className={`cursor-pointer rounded-md border p-3 transition-colors ${
                  algorithm === algo.value
                    ? "border-primary bg-primary/5"
                    : "border-border hover:bg-muted/50"
                }`}
                onClick={() => onSetAlgorithm(algo.value)}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    {algorithm === algo.value ? (
                      <CheckCircle className="h-4 w-4 text-primary" />
                    ) : (
                      <div className="h-4 w-4 rounded-full border-2" />
                    )}
                    <div>
                      <p className="text-sm font-medium">{algo.label}</p>
                      <p className="text-[10px] text-muted-foreground">
                        {algo.description}
                      </p>
                    </div>
                  </div>
                  <Badge
                    variant={
                      algo.value === "aes-256" ? "default" : "outline"
                    }
                    className="text-[10px]"
                  >
                    {algo.strength}
                  </Badge>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between">
          <div>
            <Label className="text-xs">Compatibility Mode</Label>
            <p className="text-[10px] text-muted-foreground">
              Maximize compatibility with older PDF readers
            </p>
          </div>
          <Switch
            checked={compatibilityMode}
            onCheckedChange={onSetCompatibilityMode}
          />
        </div>

        <div className="rounded-md bg-muted/50 p-3">
          <div className="flex items-start gap-2">
            <Shield className="mt-0.5 h-4 w-4 text-muted-foreground" />
            <div>
              <p className="text-xs font-medium">
                {algorithm === "aes-256"
                  ? "AES-256 Encryption"
                  : "AES-128 Encryption"}
              </p>
              <p className="text-[10px] text-muted-foreground">
                {algorithm === "aes-256"
                  ? "Military-grade encryption. Requires Acrobat 9+ or Reader 9+."
                  : "Strong encryption. Requires Acrobat 6+ or Reader 6+."}
              </p>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
