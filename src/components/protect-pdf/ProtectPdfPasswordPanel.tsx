// ============================================================
// Protect PDF - Password Panel Component
// ============================================================

import { useState, useCallback } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import {
  Eye,
  EyeOff,
  RefreshCw,
  Copy,
  Lock,
  AlertTriangle,
  CheckCircle,
} from "lucide-react"
import type { PasswordConfig, PasswordStrength } from "@/types/protectPdf"

interface ProtectPdfPasswordPanelProps {
  password: PasswordConfig
  userStrength: { strength: PasswordStrength; entropy: number; score: number; feedback: readonly string[] }
  ownerStrength: { strength: PasswordStrength; entropy: number; score: number; feedback: readonly string[] }
  hasUserPassword: boolean
  hasOwnerPassword: boolean
  hasAnyPassword: boolean
  userPasswordsMatch: boolean
  ownerPasswordsMatch: boolean
   onSetUserPassword: (password: string) => void
  onSetConfirmUserPassword: (password: string) => void
  onSetOwnerPassword: (password: string) => void
  onSetConfirmOwnerPassword: (password: string) => void
  onToggleUserPasswordVisibility: () => void
  onToggleOwnerPasswordVisibility: () => void
  onGenerateUserPassword: (options?: {
    length?: number
    includeUppercase?: boolean
    includeLowercase?: boolean
    includeNumbers?: boolean
    includeSymbols?: boolean
  }) => void
  onGenerateOwnerPassword: (options?: {
    length?: number
    includeUppercase?: boolean
    includeLowercase?: boolean
    includeNumbers?: boolean
    includeSymbols?: boolean
  }) => void
  getStrengthColor: (strength: PasswordStrength) => string
  getStrengthLabel: (strength: PasswordStrength) => string
  getStrengthBarColor: (strength: PasswordStrength) => string
}

function StrengthBar({
  strength,
  score,
  barColor,
  labelColor,
  label,
}: {
  strength: PasswordStrength
  score: number
  barColor: string
  labelColor: string
  label: string
}) {
  if (strength === "none") return null

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between">
        <span className={`text-xs font-medium ${labelColor}`}>{label}</span>
        <span className="text-[10px] text-muted-foreground">
          {score}/100
        </span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-muted">
        <div
          className={`h-full transition-all ${barColor}`}
          style={{ width: `${score}%` }}
        />
      </div>
    </div>
  )
}

export function ProtectPdfPasswordPanel({
  password,
  userStrength,
  ownerStrength,
  hasUserPassword,
  hasOwnerPassword,
  hasAnyPassword,
  userPasswordsMatch,
  ownerPasswordsMatch,
   onSetUserPassword,
  onSetConfirmUserPassword,
  onSetOwnerPassword,
  onSetConfirmOwnerPassword,
  onToggleUserPasswordVisibility,
  onToggleOwnerPasswordVisibility,
  onGenerateUserPassword,
  onGenerateOwnerPassword,
  getStrengthColor,
  getStrengthLabel,
  getStrengthBarColor,
}: ProtectPdfPasswordPanelProps) {
  const [copied, setCopied] = useState(false)

  const handleCopyPassword = useCallback(() => {
    const pw = password.userPassword || password.ownerPassword
    if (pw) {
      navigator.clipboard.writeText(pw)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
  }, [password.userPassword, password.ownerPassword])

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-sm font-semibold">
          <Lock className="h-4 w-4" />
          Password Settings
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <Label className="text-xs">Open Password (User)</Label>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Input
                type={password.showUserPassword ? "text" : "password"}
                value={password.userPassword}
                onChange={(e) => onSetUserPassword(e.target.value)}
                placeholder="Enter password to open PDF"
                className="pr-10"
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="absolute right-0 top-0 h-full w-10"
                onClick={onToggleUserPasswordVisibility}
              >
                {password.showUserPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </Button>
            </div>
            <Button
              variant="outline"
              size="icon"
              onClick={() => onGenerateUserPassword()}
              title="Generate password"
            >
              <RefreshCw className="h-4 w-4" />
            </Button>
          </div>

          {hasUserPassword && (
            <>
              <StrengthBar
                strength={userStrength.strength}
                score={userStrength.score}
                barColor={getStrengthBarColor(userStrength.strength)}
                labelColor={getStrengthColor(userStrength.strength)}
                label={getStrengthLabel(userStrength.strength)}
              />
              {userStrength.feedback.length > 0 && (
                <div className="space-y-0.5">
                  {userStrength.feedback.map((tip) => (
                    <p key={tip} className="text-[10px] text-muted-foreground">
                      {tip}
                    </p>
                  ))}
                </div>
              )}
              <div className="flex gap-2">
                <Input
                  type={password.showUserPassword ? "text" : "password"}
                  value={password.confirmUserPassword}
                  onChange={(e) => onSetConfirmUserPassword(e.target.value)}
                  placeholder="Confirm password"
                />
                {password.confirmUserPassword &&
                  (userPasswordsMatch ? (
                    <CheckCircle className="h-4 w-4 text-green-500" />
                  ) : (
                    <AlertTriangle className="h-4 w-4 text-red-500" />
                  ))}
              </div>
            </>
          )}
        </div>

        <Separator />

        <div className="space-y-2">
          <Label className="text-xs">Owner Password (Permissions)</Label>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Input
                type={password.showOwnerPassword ? "text" : "password"}
                value={password.ownerPassword}
                onChange={(e) => onSetOwnerPassword(e.target.value)}
                placeholder="Set owner password"
                className="pr-10"
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="absolute right-0 top-0 h-full w-10"
                onClick={onToggleOwnerPasswordVisibility}
              >
                {password.showOwnerPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </Button>
            </div>
            <Button
              variant="outline"
              size="icon"
              onClick={() => onGenerateOwnerPassword()}
              title="Generate password"
            >
              <RefreshCw className="h-4 w-4" />
            </Button>
          </div>

          {hasOwnerPassword && (
            <>
              <StrengthBar
                strength={ownerStrength.strength}
                score={ownerStrength.score}
                barColor={getStrengthBarColor(ownerStrength.strength)}
                labelColor={getStrengthColor(ownerStrength.strength)}
                label={getStrengthLabel(ownerStrength.strength)}
              />
              {ownerStrength.feedback.length > 0 && (
                <div className="space-y-0.5">
                  {ownerStrength.feedback.map((tip) => (
                    <p key={tip} className="text-[10px] text-muted-foreground">
                      {tip}
                    </p>
                  ))}
                </div>
              )}
              <div className="flex gap-2">
                <Input
                  type={password.showOwnerPassword ? "text" : "password"}
                  value={password.confirmOwnerPassword}
                  onChange={(e) => onSetConfirmOwnerPassword(e.target.value)}
                  placeholder="Confirm owner password"
                />
                {password.confirmOwnerPassword &&
                  (ownerPasswordsMatch ? (
                    <CheckCircle className="h-4 w-4 text-green-500" />
                  ) : (
                    <AlertTriangle className="h-4 w-4 text-red-500" />
                  ))}
              </div>
            </>
          )}
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleCopyPassword}
            disabled={!hasAnyPassword}
          >
            {copied ? (
              <CheckCircle className="mr-2 h-3 w-3" />
            ) : (
              <Copy className="mr-2 h-3 w-3" />
            )}
            {copied ? "Copied!" : "Copy Password"}
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
