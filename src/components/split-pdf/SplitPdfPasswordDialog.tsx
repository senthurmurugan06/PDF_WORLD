// ============================================================
// Split PDF - Password Dialog Component
// ============================================================

import { useState, useCallback } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useSplitPdfStore } from "@/store/splitPdfStore"

interface SplitPdfPasswordDialogProps {
  fileId: string | null
  fileName: string
  onClose: () => void
}

export function SplitPdfPasswordDialog({ fileId, fileName, onClose }: SplitPdfPasswordDialogProps) {
  const [password, setPassword] = useState("")
  const [error, setError] = useState("")
  const setFilePassword = useSplitPdfStore((s) => s.actions.setFilePassword)

  const handleSubmit = useCallback(() => {
    if (!fileId) return
    if (!password.trim()) {
      setError("Password is required")
      return
    }
    setFilePassword(fileId, password)
    onClose()
  }, [fileId, password, setFilePassword, onClose])

  if (!fileId) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="bg-background rounded-lg shadow-lg p-6 w-96 max-w-full">
        <h3 className="text-lg font-medium mb-2">Password Protected PDF</h3>
        <p className="text-sm text-muted-foreground mb-4">
          <span className="font-medium">{fileName}</span> requires a password to open.
        </p>

        <div className="space-y-3">
          <div>
            <label className="text-sm font-medium mb-1 block">Password</label>
            <Input
              type="password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value)
                setError("")
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleSubmit()
              }}
              placeholder="Enter PDF password"
              autoFocus
            />
            {error && <p className="text-xs text-red-500 mt-1">{error}</p>}
          </div>

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button onClick={handleSubmit}>Submit</Button>
          </div>
        </div>
      </div>
    </div>
  )
}
