// ============================================================
// Unlock PDF - Password Dialog Component
// ============================================================

import { useCallback, useEffect, useRef } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Eye, EyeOff, Lock, AlertTriangle } from "lucide-react"

interface UnlockPdfPasswordDialogProps {
  isOpen: boolean
  fileName: string | null
  currentPassword: string
  onSetPassword: (password: string) => void
  onValidateAndUnlock: () => void
  onCancel: () => void
  onToggleShowPassword: () => void
  showPassword: boolean
  isAnimating: boolean
  error: string | null
}

export function UnlockPdfPasswordDialog({
  isOpen,
  fileName,
  currentPassword,
  onSetPassword,
  onValidateAndUnlock,
  onCancel,
  onToggleShowPassword,
  showPassword,
  isAnimating,
  error,
}: UnlockPdfPasswordDialogProps) {
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 100)
    }
  }, [isOpen])

  const handleSubmit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault()
      if (currentPassword.trim()) {
        onValidateAndUnlock()
      }
    },
    [currentPassword, onValidateAndUnlock]
  )

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onCancel()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Lock className="h-5 w-5 text-amber-500" />
            Password Required
          </DialogTitle>
          <DialogDescription>
            {fileName
              ? `"${fileName}" is password-protected. Enter the password to unlock.`
              : "This PDF is password-protected. Enter the password to unlock."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="password">Password</Label>
            <div className="relative">
              <Input
                ref={inputRef}
                id="password"
                type={showPassword ? "text" : "password"}
                value={currentPassword}
                onChange={(e) => onSetPassword(e.target.value)}
                placeholder="Enter PDF password"
                className="pr-10"
                autoComplete="off"
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="absolute right-0 top-0 h-full w-10"
                onClick={onToggleShowPassword}
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </Button>
            </div>
          </div>

          {error && (
            <div className="flex items-center gap-2 rounded-md bg-destructive/10 p-3 text-sm text-destructive">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              {error}
            </div>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onCancel}>
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={!currentPassword.trim() || isAnimating}
            >
              {isAnimating ? (
                <>
                  <div className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                  Validating...
                </>
              ) : (
                "Unlock"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
