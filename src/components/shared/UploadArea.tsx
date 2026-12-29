import { useState, useRef, DragEvent, ChangeEvent } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { UploadCloud, X, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

interface UploadAreaProps {
  onFilesSelected: (files: File[]) => void
  accept?: string
  multiple?: boolean
  maxSizeMB?: number
  isUploading?: boolean
}

export function UploadArea({
  onFilesSelected,
  accept = "application/pdf",
  multiple = true,
  maxSizeMB = 50,
  isUploading = false,
}: UploadAreaProps) {
  const [isDragging, setIsDragging] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(true)
  }

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(false)
  }

  // The accept attribute only filters the picker; drag-and-drop
  // bypasses it, so enforce the same types here.
  const matchesAccept = (file: File): boolean => {
    if (!accept) return true
    return accept.split(",").some((token) => {
      const t = token.trim().toLowerCase()
      if (!t) return false
      if (t.startsWith(".")) return file.name.toLowerCase().endsWith(t)
      if (t.endsWith("/*")) return file.type.toLowerCase().startsWith(t.slice(0, -1))
      return file.type.toLowerCase() === t
    })
  }

  const validateFiles = (files: File[]) => {
    setError(null)
    const validFiles: File[] = []
    const rejected: string[] = []

    for (const file of files) {
      if (file.size === 0) {
        rejected.push(`${file.name} is empty (0 bytes) and cannot be processed`)
        continue
      }
      if (file.size > maxSizeMB * 1024 * 1024) {
        rejected.push(`${file.name} exceeds the ${maxSizeMB}MB limit`)
        continue
      }
      if (!matchesAccept(file)) {
        rejected.push(`${file.name} is not a supported file type for this tool`)
        continue
      }
      validFiles.push(file)
    }
    if (rejected.length > 0) setError(rejected.join("; ") + ".")

    if (!multiple && validFiles.length > 1) {
      onFilesSelected([validFiles[0]])
    } else if (validFiles.length > 0) {
      onFilesSelected(validFiles)
    }
  }

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(false)
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      validateFiles(Array.from(e.dataTransfer.files))
    }
  }

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      validateFiles(Array.from(e.target.files))
    }
    // Allow re-selecting the same file later
    e.target.value = ""
  }

  return (
    <div className="w-full">
      <div
        className={cn(
          "relative group overflow-hidden rounded-3xl border-2 border-dashed p-10 md:p-16 text-center transition-all duration-300 ease-out",
          isDragging
            ? "border-primary bg-primary/5"
            : "border-border hover:border-primary/50 bg-card hover:bg-muted/50"
        )}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
      >
        <input
          type="file"
          ref={fileInputRef}
          className="hidden"
          accept={accept}
          multiple={multiple}
          // The input sits inside the clickable drop area: without this,
          // the programmatic click bubbles up and re-triggers the area's
          // onClick, opening the file picker a second time.
          onClick={(e) => e.stopPropagation()}
          onChange={handleFileChange}
          disabled={isUploading}
        />

        <div className="relative z-10 flex flex-col items-center justify-center space-y-4">
          <motion.div
            animate={{ y: isDragging ? -10 : 0, scale: isDragging ? 1.1 : 1 }}
            transition={{ type: "spring", stiffness: 300, damping: 20 }}
            className="rounded-full bg-primary/10 p-5 text-primary"
          >
            {isUploading ? (
              <Loader2 className="h-10 w-10 animate-spin" />
            ) : (
              <UploadCloud className="h-10 w-10" />
            )}
          </motion.div>
          
          <div className="space-y-1">
            <h3 className="text-2xl font-semibold tracking-tight">
              {isUploading ? "Uploading..." : "Choose files"}
            </h3>
            <p className="text-muted-foreground text-sm">
              or drop files here
            </p>
          </div>

          {!isUploading && (
            <div className="flex flex-wrap items-center justify-center gap-3 mt-4 pt-4 border-t w-full max-w-sm">
              <span className="text-xs text-muted-foreground uppercase tracking-wider font-medium">Or import from</span>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" className="h-8 text-xs bg-background" onClick={(e) => e.stopPropagation()}>Google Drive</Button>
                <Button variant="outline" size="sm" className="h-8 text-xs bg-background" onClick={(e) => e.stopPropagation()}>Dropbox</Button>
              </div>
            </div>
          )}
        </div>
      </div>

      <AnimatePresence>
        {error && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="mt-4 p-4 rounded-xl bg-destructive/10 text-destructive text-sm flex items-start gap-3"
          >
            <div className="flex-1">{error}</div>
            <button onClick={() => setError(null)} className="text-destructive/70 hover:text-destructive">
              <X className="h-4 w-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
