// ============================================================
// Word to PDF - Top Toolbar
// ============================================================

import { useRef } from "react"
import { Button } from "@/components/ui/button"
import {
  ArrowLeft,
  FileText,
  Settings2,
  Trash2,
  Play,
} from "lucide-react"
import { useWordToPdfStore } from "@/store/wordToPdfStore"

interface WordToolbarProps {
  onBack?: () => void
}

export default function WordToolbar({ onBack }: WordToolbarProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const files = useWordToPdfStore((s) => s.files)
  const isConverting = useWordToPdfStore((s) => s.isConverting)
  const addFiles = useWordToPdfStore((s) => s.actions.addFiles)
  const clearFiles = useWordToPdfStore((s) => s.actions.clearFiles)
  const toggleSettings = useWordToPdfStore((s) => s.actions.toggleSettings)
  const startConversion = useWordToPdfStore((s) => s.actions.startConversion)
  const showSettings = useWordToPdfStore((s) => s.showSettings)

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      addFiles([...Array.from(e.target.files)])
      e.target.value = ""
    }
  }

  return (
    <div className="h-14 border-b bg-card flex items-center px-4 gap-3 shrink-0">
      {/* Back */}
      {onBack && (
        <Button variant="ghost" size="icon" onClick={onBack}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
      )}

      {/* Title */}
      <div className="flex items-center gap-2 mr-auto">
        <FileText className="h-5 w-5 text-blue-600" />
        <span className="font-semibold text-sm">Word to PDF</span>
        {files.length > 0 && (
          <span className="text-xs text-muted-foreground">
            {files.length} file{files.length !== 1 ? "s" : ""}
          </span>
        )}
      </div>

      {/* Add Files */}
      <input
        ref={inputRef}
        type="file"
        accept=".doc,.docx,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        multiple
        className="hidden"
        onChange={handleFileChange}
      />
      <Button
        variant="outline"
        size="sm"
        onClick={() => inputRef.current?.click()}
        disabled={isConverting}
      >
        <FileText className="h-4 w-4 mr-1" />
        Add Files
      </Button>

      {/* Clear */}
      {files.length > 0 && (
        <Button variant="ghost" size="sm" onClick={clearFiles} disabled={isConverting}>
          <Trash2 className="h-4 w-4 mr-1" />
          Clear
        </Button>
      )}

      {/* Settings */}
      <Button
        variant={showSettings ? "secondary" : "ghost"}
        size="icon"
        onClick={toggleSettings}
      >
        <Settings2 className="h-4 w-4" />
      </Button>

      {/* Convert */}
      <Button
        size="sm"
        onClick={startConversion}
        disabled={files.length === 0 || isConverting}
      >
        <Play className="h-4 w-4 mr-1" />
        Convert
      </Button>
    </div>
  )
}
