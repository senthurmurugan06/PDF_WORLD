// ============================================================
// Extract Pages - Password Dialog Component
// ============================================================

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useExtractPagesStore } from "@/store/extractPagesStore"

interface ExtractPdfPasswordDialogProps {
  docId: string | null
  docName: string
  onClose: () => void
}

export function ExtractPdfPasswordDialog({ docId, docName, onClose }: ExtractPdfPasswordDialogProps) {
  const [password, setPassword] = useState("")
  const [isVerifying, setIsVerifying] = useState(false)
  const [error, setError] = useState("")

  const setDocumentPassword = useExtractPagesStore((s) => s.actions.setDocumentPassword)

  if (!docId) return null

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!password.trim()) return

    setIsVerifying(true)
    setError("")

    try {
      setDocumentPassword(docId, password)
      onClose()
      setPassword("")
    } catch {
      setError("Invalid password. Please try again.")
    } finally {
      setIsVerifying(false)
    }
  }

  const handleCancel = () => {
    onClose()
    setPassword("")
    setError("")
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="bg-background rounded-lg shadow-lg p-6 w-[400px]">
        <div className="flex items-center gap-3 mb-4">
          <span className="text-2xl">🔒</span>
          <div>
            <h3 className="text-lg font-medium">Password Protected</h3>
            <p className="text-sm text-muted-foreground truncate">{docName}</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Input
              type="password"
              placeholder="Enter PDF password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoFocus
              disabled={isVerifying}
            />
            {error && (
              <p className="text-sm text-red-600 mt-1">{error}</p>
            )}
          </div>

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={handleCancel}
              disabled={isVerifying}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isVerifying || !password.trim()}
            >
              {isVerifying ? "Verifying..." : "Unlock"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}
