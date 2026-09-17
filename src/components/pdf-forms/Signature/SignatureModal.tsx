// ============================================================
// PDF Forms - Signature Modal
// ============================================================

import { useCallback, useRef, useState } from "react"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { usePDFFormsStore } from "@/store/pdfFormsStore"
import { PenTool, Type, Upload, Trash2 } from "lucide-react"

interface SignatureModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

type SignatureTab = "draw" | "type" | "upload"

export function SignatureModal({ open, onOpenChange }: SignatureModalProps) {
  const { selectedFieldId, actions } = usePDFFormsStore()
  const [activeTab, setActiveTab] = useState<SignatureTab>("draw")
  const [typedName, setTypedName] = useState("")
  const [signatureColor, setSignatureColor] = useState("#000000")
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const isDrawingRef = useRef(false)
  const lastPointRef = useRef({ x: 0, y: 0 })

  const handleStartDrawing = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
      isDrawingRef.current = true
      const canvas = canvasRef.current
      if (!canvas) return

      const rect = canvas.getBoundingClientRect()
      const clientX = "touches" in e ? e.touches[0].clientX : e.clientX
      const clientY = "touches" in e ? e.touches[0].clientY : e.clientY
      lastPointRef.current = {
        x: clientX - rect.left,
        y: clientY - rect.top,
      }
    },
    []
  )

  const handleDraw = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
      if (!isDrawingRef.current) return
      const canvas = canvasRef.current
      if (!canvas) return

      const ctx = canvas.getContext("2d")
      if (!ctx) return

      const rect = canvas.getBoundingClientRect()
      const clientX = "touches" in e ? e.touches[0].clientX : e.clientX
      const clientY = "touches" in e ? e.touches[0].clientY : e.clientY
      const x = clientX - rect.left
      const y = clientY - rect.top

      ctx.beginPath()
      ctx.moveTo(lastPointRef.current.x, lastPointRef.current.y)
      ctx.lineTo(x, y)
      ctx.strokeStyle = signatureColor
      ctx.lineWidth = 2
      ctx.lineCap = "round"
      ctx.stroke()

      lastPointRef.current = { x, y }
    },
    [signatureColor]
  )

  const handleStopDrawing = useCallback(() => {
    isDrawingRef.current = false
  }, [])

  const handleClear = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext("2d")
    if (!ctx) return
    ctx.clearRect(0, 0, canvas.width, canvas.height)
  }, [])

  const handleApply = useCallback(() => {
    if (!selectedFieldId) return

    let signatureData = ""

    if (activeTab === "draw") {
      const canvas = canvasRef.current
      if (canvas) {
        signatureData = canvas.toDataURL("image/png")
      }
    } else if (activeTab === "type") {
      // Create a canvas with typed text
      const canvas = document.createElement("canvas")
      canvas.width = 300
      canvas.height = 80
      const ctx = canvas.getContext("2d")
      if (ctx) {
        ctx.fillStyle = "#ffffff"
        ctx.fillRect(0, 0, canvas.width, canvas.height)
        ctx.font = "italic 32px Georgia"
        ctx.fillStyle = signatureColor
        ctx.textBaseline = "middle"
        ctx.fillText(typedName || "Signature", 20, 40)
        signatureData = canvas.toDataURL("image/png")
      }
    }

    if (signatureData) {
      actions.setFieldValue(selectedFieldId, signatureData)
    }

    onOpenChange(false)
    setTypedName("")
  }, [activeTab, typedName, signatureColor, selectedFieldId, actions, onOpenChange])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[480px]">
        <DialogHeader>
          <DialogTitle>Add Signature</DialogTitle>
        </DialogHeader>

        {/* Tabs */}
        <div className="flex gap-1 bg-gray-100 p-1 rounded-lg">
          {([
            { id: "draw", icon: PenTool, label: "Draw" },
            { id: "type", icon: Type, label: "Type" },
            { id: "upload", icon: Upload, label: "Upload" },
          ] as const).map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-md text-xs font-medium transition-all ${
                activeTab === tab.id
                  ? "bg-white text-gray-900 shadow-sm"
                  : "text-gray-500 hover:text-gray-700"
              }`}
            >
              <tab.icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="mt-4">
          {activeTab === "draw" && (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <Label className="text-xs">Color:</Label>
                <input
                  type="color"
                  value={signatureColor}
                  onChange={(e) => setSignatureColor(e.target.value)}
                  className="w-6 h-6 rounded border p-0 cursor-pointer"
                />
              </div>
              <div className="border border-gray-200 rounded-lg bg-white">
                <canvas
                  ref={canvasRef}
                  width={400}
                  height={120}
                  className="w-full cursor-crosshair"
                  onMouseDown={handleStartDrawing}
                  onMouseMove={handleDraw}
                  onMouseUp={handleStopDrawing}
                  onMouseLeave={handleStopDrawing}
                  onTouchStart={handleStartDrawing}
                  onTouchMove={handleDraw}
                  onTouchEnd={handleStopDrawing}
                />
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={handleClear}
                className="h-7 text-[10px] gap-1"
              >
                <Trash2 className="w-3 h-3" /> Clear
              </Button>
            </div>
          )}

          {activeTab === "type" && (
            <div className="space-y-3">
              <div className="space-y-2">
                <Label className="text-xs">Your Name</Label>
                <Input
                  placeholder="Type your name..."
                  value={typedName}
                  onChange={(e) => setTypedName(e.target.value)}
                />
              </div>
              <div className="flex items-center gap-2">
                <Label className="text-xs">Color:</Label>
                <input
                  type="color"
                  value={signatureColor}
                  onChange={(e) => setSignatureColor(e.target.value)}
                  className="w-6 h-6 rounded border p-0 cursor-pointer"
                />
              </div>
              <div className="border border-gray-200 rounded-lg bg-white p-4 flex items-center justify-center h-20">
                <span
                  className="text-2xl italic"
                  style={{
                    fontFamily: "Georgia",
                    color: signatureColor,
                  }}
                >
                  {typedName || "Preview"}
                </span>
              </div>
            </div>
          )}

          {activeTab === "upload" && (
            <div className="border-2 border-dashed border-gray-200 rounded-lg p-8 text-center">
              <Upload className="w-8 h-8 mx-auto text-gray-300 mb-2" />
              <p className="text-xs text-gray-500">
                Drag & drop an image or click to browse
              </p>
              <input
                type="file"
                accept="image/*"
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              />
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={handleApply}
            disabled={activeTab === "type" && !typedName.trim()}
          >
            Apply Signature
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
