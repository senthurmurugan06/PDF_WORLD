// ============================================================
// Remove Pages - Password Dialog Component
// ============================================================

import { useState, useCallback } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useRemovePagesStore } from "@/store/removePagesStore"

interface RemovePdfPasswordDialogProps {
  docId: string | null
  docName: string
  onClose: () => void
}

export function RemovePdfPasswordDialog({ docId, docName, onClose }: RemovePdfPasswordDialogProps) {
  const [password, setPassword] = useState("")
  const [error, setError] = useState("")
  const setDocumentPassword = useRemovePagesStore((s) => s.actions.setDocumentPassword)

  const handleSubmit = useCallback(() => {
    if (!docId) return
    if (!password.trim()) {
      setError("Password is required")
      return
    }
    setDocumentPassword(docId, password)
    onClose()
  }, [docId, password, setDocumentPassword, onClose])

  if (!docId) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="bg-background rounded-lg shadow-lg p-6 w-96 max-w-full">
        <h3 className="text-lg font-medium mb-2">Password Protected PDF</h3>
        <p className="text-sm text-muted-foreground mb-4">
          <span className="font-medium">{docName}</span> requires a password to open.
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
