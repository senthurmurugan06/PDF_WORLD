import { useEffect, useState, useRef } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { X, Download, ZoomIn, ZoomOut, RotateCw, Loader2, FileX } from "lucide-react"
import { Button } from "@/components/ui/button"
import { getFileBlob } from "@/lib/fileStorage"
import { downloadBlob } from "@/lib/converters"
import { RecentFile } from "@/lib/recentFiles"

interface FileViewerProps {
  file: RecentFile | null
  onClose: () => void
}

export function FileViewer({ file, onClose }: FileViewerProps) {
  const [blobUrl, setBlobUrl] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [notFound, setNotFound] = useState(false)
  const [zoom, setZoom]   = useState(1)
  const [rotate, setRotate] = useState(0)
  const prevUrl = useRef<string | null>(null)

  useEffect(() => {
    if (!file) return

    setLoading(true)
    setNotFound(false)
    setBlobUrl(null)
    setZoom(1)
    setRotate(0)

    getFileBlob(file.id)
      .then(blob => {
        if (!blob) { setNotFound(true); setLoading(false); return }
        const url = URL.createObjectURL(blob)
        prevUrl.current = url
        setBlobUrl(url)
        setLoading(false)
      })
      .catch(() => { setNotFound(true); setLoading(false) })

    return () => {
      if (prevUrl.current) {
        URL.revokeObjectURL(prevUrl.current)
        prevUrl.current = null
      }
    }
  }, [file?.id])

  const handleDownload = async () => {
    if (!file) return
    const blob = await getFileBlob(file.id)
    if (blob) downloadBlob(blob, file.name.replace(/\.[^.]+$/, "") + ".pdf")
  }

  if (!file) return null

  return (
    <AnimatePresence>
      <motion.div
        key="overlay"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
        onClick={onClose}
      >
        <motion.div
          key="panel"
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          transition={{ type: "spring", stiffness: 300, damping: 30 }}
          className="relative bg-card border rounded-2xl shadow-2xl w-full max-w-5xl h-[90vh] flex flex-col overflow-hidden"
          onClick={e => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-center justify-between px-5 py-3 border-b bg-muted/30 shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                <span className="text-primary text-xs font-bold">PDF</span>
              </div>
              <div className="min-w-0">
                <p className="font-semibold text-sm truncate">{file.name}</p>
                <p className="text-xs text-muted-foreground">{file.tool} · {file.size}</p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0 ml-4">
              {/* Zoom controls */}
              <Button
                variant="ghost" size="icon" className="h-8 w-8"
                onClick={() => setZoom(z => Math.max(0.5, z - 0.25))}
                title="Zoom out"
              >
                <ZoomOut className="h-4 w-4" />
              </Button>
              <span className="text-xs text-muted-foreground w-10 text-center">
                {Math.round(zoom * 100)}%
              </span>
              <Button
                variant="ghost" size="icon" className="h-8 w-8"
                onClick={() => setZoom(z => Math.min(3, z + 0.25))}
                title="Zoom in"
              >
                <ZoomIn className="h-4 w-4" />
              </Button>

              {/* Rotate */}
              <Button
                variant="ghost" size="icon" className="h-8 w-8"
                onClick={() => setRotate(r => (r + 90) % 360)}
                title="Rotate"
              >
                <RotateCw className="h-4 w-4" />
              </Button>

              {/* Download */}
              <Button variant="ghost" size="icon" className="h-8 w-8" onClick={handleDownload} title="Download">
                <Download className="h-4 w-4" />
              </Button>

              {/* Close */}
              <Button variant="ghost" size="icon" className="h-8 w-8 ml-1" onClick={onClose}>
                <X className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {/* Body */}
          <div className="flex-1 overflow-auto bg-muted/20 flex items-center justify-center">
            {loading && (
              <div className="flex flex-col items-center gap-3 text-muted-foreground">
                <Loader2 className="h-10 w-10 animate-spin text-primary" />
                <p className="text-sm">Loading file…</p>
              </div>
            )}

            {notFound && !loading && (
              <div className="flex flex-col items-center gap-4 text-muted-foreground max-w-xs text-center">
                <FileX className="h-14 w-14 text-muted-foreground/50" />
                <p className="font-semibold text-foreground">File not available</p>
                <p className="text-sm">
                  The processed file was cleared from this browser's storage.
                  Re-process the file to view it again.
                </p>
              </div>
            )}

            {blobUrl && !loading && (
              <div
                style={{
                  transform: `scale(${zoom}) rotate(${rotate}deg)`,
                  transformOrigin: "center center",
                  transition: "transform 0.2s ease",
                  width: "100%",
                  height: "100%",
                }}
              >
                <iframe
                  src={blobUrl}
                  title={file.name}
                  className="w-full h-full border-0"
                  style={{ minHeight: "600px" }}
                />
              </div>
            )}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  )
}
