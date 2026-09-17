import { useRef, useState, useEffect } from "react"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { pdfjsLib } from "@/lib/pdfjs"

interface CropPDFEditorProps {
  files: File[]
  pageItems: any[]
  cropCurrentPage: number
  setCropCurrentPage: (p: number) => void
  cropTotalPages: number
  cropBoxes: Record<number, { x: number; y: number; w: number; h: number }>
  setCropBoxes: React.Dispatch<React.SetStateAction<Record<number, { x: number; y: number; w: number; h: number }>>>
}

export function CropPDFEditor({
  files,
  pageItems,
  cropCurrentPage,
  setCropCurrentPage,
  cropTotalPages,
  cropBoxes,
  setCropBoxes
}: CropPDFEditorProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const [isDrawing, setIsDrawing] = useState(false)
  const [startPos, setStartPos] = useState({ x: 0, y: 0 })
  const [currentBox, setCurrentBox] = useState<{ x: number, y: number, w: number, h: number } | null>(null)

  useEffect(() => {
    const renderPage = async () => {
      const item = pageItems.find((_, index) => (index + 1) === cropCurrentPage)
      if (!item) return
      const file = files[item.fileIndex]
      if (!file) return

      try {
        const arrayBuffer = await file.arrayBuffer()
        const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise
        const page = await pdf.getPage(item.pageNumber)
        
        const canvas = canvasRef.current
        if (!canvas) return
        
        const context = canvas.getContext("2d")
        if (!context) return
        
        const viewport = page.getViewport({ scale: 1.2 }) 
        canvas.width = viewport.width
        canvas.height = viewport.height
        
        const renderContext: any = {
          canvasContext: context,
          viewport: viewport,
        }
        await page.render(renderContext).promise
      } catch (err) {
        console.error("Failed to render page for crop", err)
      }
    }
    renderPage()
  }, [cropCurrentPage, files, pageItems])

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!containerRef.current) return
    const rect = containerRef.current.getBoundingClientRect()
    const x = e.clientX - rect.left
    const y = e.clientY - rect.top
    setStartPos({ x, y })
    setIsDrawing(true)
    setCurrentBox({ x, y, w: 0, h: 0 })
  }

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isDrawing || !containerRef.current) return
    const rect = containerRef.current.getBoundingClientRect()
    const currentX = e.clientX - rect.left
    const currentY = e.clientY - rect.top

    setCurrentBox({
      x: Math.min(startPos.x, currentX),
      y: Math.min(startPos.y, currentY),
      w: Math.abs(currentX - startPos.x),
      h: Math.abs(currentY - startPos.y)
    })
  }

  const handleMouseUp = () => {
    if (!isDrawing || !containerRef.current || !currentBox) return
    setIsDrawing(false)
    
    const rect = containerRef.current.getBoundingClientRect()
    const percentageBox = {
      x: currentBox.x / rect.width,
      y: currentBox.y / rect.height,
      w: currentBox.w / rect.width,
      h: currentBox.h / rect.height
    }

    if (percentageBox.w > 0.01 && percentageBox.h > 0.01) {
      setCropBoxes(prev => ({
        ...prev,
        [cropCurrentPage]: percentageBox
      }))
    }
  }

  const displayBox = currentBox && isDrawing 
    ? currentBox 
    : cropBoxes[cropCurrentPage] && containerRef.current
      ? {
          x: cropBoxes[cropCurrentPage].x * containerRef.current.getBoundingClientRect().width,
          y: cropBoxes[cropCurrentPage].y * containerRef.current.getBoundingClientRect().height,
          w: cropBoxes[cropCurrentPage].w * containerRef.current.getBoundingClientRect().width,
          h: cropBoxes[cropCurrentPage].h * containerRef.current.getBoundingClientRect().height
        }
      : null

  return (
    <div className="flex flex-col items-center space-y-4 w-full max-w-full overflow-hidden">
      <div className="flex items-center gap-4 text-sm font-medium">
        <button 
          onClick={() => setCropCurrentPage(Math.max(1, cropCurrentPage - 1))}
          disabled={cropCurrentPage <= 1}
          className="p-2 rounded-full hover:bg-muted disabled:opacity-50"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>
        <span>Page {cropCurrentPage} of {cropTotalPages}</span>
        <button 
          onClick={() => setCropCurrentPage(Math.min(cropTotalPages, cropCurrentPage + 1))}
          disabled={cropCurrentPage >= cropTotalPages}
          className="p-2 rounded-full hover:bg-muted disabled:opacity-50"
        >
          <ChevronRight className="w-5 h-5" />
        </button>
      </div>

      <div 
        ref={containerRef}
        className="relative border rounded-lg shadow-sm bg-white overflow-hidden cursor-crosshair select-none touch-none inline-block max-w-full"
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
      >
        <canvas ref={canvasRef} className="max-w-full max-h-[60vh] w-auto h-auto object-contain pointer-events-none block" />
        
        {displayBox && (
          <div 
            className="absolute border-2 border-primary bg-primary/20 pointer-events-none"
            style={{
              left: `${displayBox.x}px`,
              top: `${displayBox.y}px`,
              width: `${displayBox.w}px`,
              height: `${displayBox.h}px`
            }}
          />
        )}

        {!displayBox && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/5 pointer-events-none">
            <span className="bg-white/90 px-3 py-1.5 rounded-full text-xs font-medium text-muted-foreground shadow-sm">
              Drag to draw crop region
            </span>
          </div>
        )}
      </div>
    </div>
  )
}
