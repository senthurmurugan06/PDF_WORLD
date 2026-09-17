// ============================================================
// Excel to PDF - Conversion Progress Panel
// ============================================================

import { useNavigate } from "react-router-dom"
import { CheckCircle, XCircle, Download, Loader2, ArrowRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useSpreadsheetConversion } from "@/hooks/useSpreadsheetConversion"

const CONTINUE_TOOLS = [
  { id: "compress-pdf", label: "Compress PDF" },
  { id: "protect-pdf", label: "Protect PDF" },
  { id: "sign-pdf", label: "Sign PDF" },
  { id: "ai-summarizer", label: "AI Summarizer" },
  { id: "translate-pdf", label: "Translate PDF" },
  { id: "pdf-to-markdown", label: "PDF to Markdown" },
  { id: "compare-pdf", label: "Compare PDF" },
]

export default function ExcelConversionProgress() {
  const navigate = useNavigate()
  const {
    activeJobs,
    completedJobs,
    failedJobs,
    isConverting,
    totalProgress,
    currentMessage,
    cancelConversion,
    clearCompletedJobs,
    downloadResult,
  } = useSpreadsheetConversion()

  const hasAnyJobs = activeJobs.length > 0 || completedJobs.length > 0 || failedJobs.length > 0

  if (!hasAnyJobs) return null

  return (
    <div className="border-t border-border bg-card px-4 py-3">
      {isConverting && (
        <div className="mb-3">
          <div className="flex items-center justify-between mb-1">
            <div className="flex items-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin text-green-500" />
              <span className="text-xs font-medium">{currentMessage}</span>
            </div>
            <span className="text-xs text-muted-foreground">{Math.round(totalProgress)}%</span>
          </div>
          <div className="w-full bg-muted rounded-full h-1.5">
            <div
              className="bg-green-500 h-1.5 rounded-full transition-all duration-300"
              style={{ width: `${totalProgress}%` }}
            />
          </div>
        </div>
      )}

      <div className="space-y-1 max-h-32 overflow-y-auto">
        {activeJobs.map((job) => (
          <div key={job.id} className="flex items-center gap-2 text-xs">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-green-500 shrink-0" />
            <span className="truncate flex-1">{job.message}</span>
            <span className="text-muted-foreground">{Math.round(job.progress)}%</span>
          </div>
        ))}

        {completedJobs.map((job) => (
          <div key={job.id} className="flex items-center gap-2 text-xs">
            <CheckCircle className="h-3.5 w-3.5 text-green-500 shrink-0" />
            <span className="truncate flex-1 text-green-700">
              {job.result?.filename || "Completed"}
            </span>
            <Button
              variant="ghost"
              size="sm"
              className="h-6 w-6 p-0"
              onClick={() => downloadResult(job.id)}
            >
              <Download className="h-3 w-3" />
            </Button>
          </div>
        ))}

        {failedJobs.map((job) => (
          <div key={job.id} className="flex items-center gap-2 text-xs">
            <XCircle className="h-3.5 w-3.5 text-red-500 shrink-0" />
            <span className="truncate flex-1 text-red-600">
              {job.sheetName}: {job.error || "Failed"}
            </span>
          </div>
        ))}
      </div>

      {(completedJobs.length > 0 || failedJobs.length > 0) && (
        <div className="flex items-center gap-2 mt-2 pt-2 border-t border-border">
          <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={clearCompletedJobs}>
            Clear Results
          </Button>
          {isConverting && (
            <Button variant="outline" size="sm" className="h-7 text-xs" onClick={cancelConversion}>
              Cancel
            </Button>
          )}
          {completedJobs.length > 0 && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" className="h-7 text-xs ml-auto">
                  Continue to...
                  <ArrowRight className="h-3 w-3 ml-1" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {CONTINUE_TOOLS.map((tool) => (
                  <DropdownMenuItem
                    key={tool.id}
                    onClick={() => navigate(`/tools/${tool.id}`)}
                  >
                    {tool.label}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      )}
    </div>
  )
}
