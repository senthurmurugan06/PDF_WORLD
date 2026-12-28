// Honest server/engine notice for PDF->Office tools (Phase 52).
// Shown when the health check finds the conversion server
// unreachable, the engine unavailable, or the engine disabled
// pending a licence decision. Conversion is never silently
// degraded to the old in-browser heuristic instead.

import { AlertTriangle } from "lucide-react"

export default function ConversionServerNotice({
  notice,
}: {
  notice: string | null
}) {
  if (!notice) return null
  return (
    <div
      role="alert"
      className="flex items-start gap-2 border-b border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-800"
    >
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
      <p>{notice}</p>
    </div>
  )
}
