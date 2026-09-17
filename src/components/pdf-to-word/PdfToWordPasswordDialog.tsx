// ============================================================
// PDF to Word - Password Dialog
// ============================================================

import { useState } from "react"
import { Lock, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { usePdfToWordStore } from "@/store/pdfToWordStore"

interface PasswordDialogProps {
  fileId: string
  fileName: string
  onClose: () => void
}

export default function PasswordDialog({ fileId, fileName, onClose }: PasswordDialogProps) {
  const [password, setPassword] = useState("")
  const [error, setError] = useState("")
  const setFilePassword = usePdfToWordStore((s) => s.actions.setFilePassword)
  const removeFile = usePdfToWordStore((s) => s.actions.removeFile)

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!password.trim()) {
      setError("Please enter the password")
      return
    }
    setFilePassword(fileId, password)
    onClose()
  }

  const handleSkip = () => {
    removeFile(fileId)
    onClose()
  }

  return (
    <div className="fixed inset-0 z-[60] bg-black/50 flex items-center justify-center">
      <div className="bg-card rounded-lg shadow-xl border p-6 w-full max-w-sm">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Lock className="h-5 w-5 text-yellow-500" />
            <h3 className="text-sm font-semibold">Password Required</h3>
          </div>
          <Button variant="ghost" size="sm" className="h-6 w-6 p-0" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        </div>

        <p className="text-xs text-muted-foreground mb-4">
          <span className="font-medium">{fileName}</span> is password protected.
          Please enter the password to continue.
        </p>

        <form onSubmit={handleSubmit}>
          <div className="space-y-2 mb-4">
            <Label className="text-xs">Password</Label>
            <Input
              type="password"
              value={password}
              onChange={(e) => { setPassword(e.target.value); setError("") }}
              placeholder="Enter PDF password"
              className="h-8 text-xs"
              autoFocus
            />
            {error && <p className="text-xs text-red-500">{error}</p>}
          </div>

          <div className="flex gap-2 justify-end">
            <Button type="button" variant="outline" size="sm" className="h-8 text-xs" onClick={handleSkip}>
              Remove File
            </Button>
            <Button type="submit" size="sm" className="h-8 text-xs">
              Unlock
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}
