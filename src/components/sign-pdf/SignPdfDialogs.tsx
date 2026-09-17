import { useCallback, useRef, useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { useSignatureCanvas } from "@/hooks/sign-pdf/useSignatureCanvas"
import { useSignPdfStore } from "@/store/signPdfStore"
import { cn } from "@/lib/utils"
import { Pencil, Type, Upload } from "lucide-react"
import { STAMP_CONFIGS } from "@/types/signPdf"
import type { StampConfig } from "@/types/signPdf"

interface SignatureCanvasDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

type Tab = "draw" | "type" | "upload"

export function SignatureCanvasDialog({
  open,
  onOpenChange,
}: SignatureCanvasDialogProps) {
  const { canvasRef, strokes, setStrokes, isDrawing, setIsDrawing, commit, clear, undo, canUndo } =
    useSignatureCanvas()
  const actions = useSignPdfStore((s) => s.actions)
  const [activeTab, setActiveTab] = useState<Tab>("draw")
  const [typedText, setTypedText] = useState("")
  const [imagePreview, setImagePreview] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleSave = useCallback(() => {
    if (activeTab === "draw") {
      const dataUrl = commit()
      if (dataUrl) {
        actions.saveSignature({
          name: "My Signature",
          type: "signature",
          imageDataUrl: dataUrl,
          strokes: strokes as never[],
          mode: "draw",
        })
        actions.setActiveTool("select")
        onOpenChange(false)
      }
    } else if (activeTab === "type" && typedText.trim()) {
      const canvas = document.createElement("canvas")
      canvas.width = 400
      canvas.height = 80
      const ctx = canvas.getContext("2d")
      if (ctx) {
        ctx.fillStyle = "white"
        ctx.fillRect(0, 0, 400, 80)
        ctx.font = "italic 36px 'Brush Script MT', cursive"
        ctx.fillStyle = "black"
        ctx.textAlign = "center"
        ctx.textBaseline = "middle"
        ctx.fillText(typedText, 200, 40)
      }
      const dataUrl = canvas.toDataURL("image/png")
      actions.saveSignature({
        name: typedText,
        type: "signature",
        imageDataUrl: dataUrl,
        strokes: [],
        mode: "type",
      })
      actions.setActiveTool("select")
      onOpenChange(false)
    } else if (activeTab === "upload" && imagePreview) {
      actions.saveSignature({
        name: "Uploaded Signature",
        type: "signature",
        imageDataUrl: imagePreview,
        strokes: [],
        mode: "upload",
      })
      actions.setActiveTool("select")
      onOpenChange(false)
    }
  }, [activeTab, commit, typedText, imagePreview, actions, onOpenChange, strokes])

  const handleImageUpload = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0]
      if (!file) return
      const reader = new FileReader()
      reader.onload = () => setImagePreview(reader.result as string)
      reader.readAsDataURL(file)
    },
    []
  )

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Create Signature</DialogTitle>
        </DialogHeader>

        <div className="flex gap-1 border-b mb-4">
          {(["draw", "type", "upload"] as Tab[]).map((tab) => (
            <button
              key={tab}
              className={cn(
                "px-3 py-2 text-sm font-medium border-b-2 transition-colors",
                activeTab === tab
                  ? "border-primary text-primary"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              )}
              onClick={() => setActiveTab(tab)}
            >
              {tab === "draw" && <Pencil className="inline h-4 w-4 mr-1" />}
              {tab === "type" && <Type className="inline h-4 w-4 mr-1" />}
              {tab === "upload" && <Upload className="inline h-4 w-4 mr-1" />}
              {tab.charAt(0).toUpperCase() + tab.slice(1)}
            </button>
          ))}
        </div>

        {activeTab === "draw" && (
          <div className="space-y-3">
            <canvas
              ref={canvasRef}
              width={400}
              height={120}
              className="w-full border rounded bg-white cursor-crosshair"
              onMouseDown={(e) => {
                setIsDrawing(true)
                const rect = e.currentTarget.getBoundingClientRect()
                setStrokes([
                  ...strokes,
                  {
                    points: [{ x: e.clientX - rect.left, y: e.clientY - rect.top }],
                    color: "black",
                    width: 2,
                  },
                ])
              }}
              onMouseMove={(e) => {
                if (!isDrawing) return
                const rect = e.currentTarget.getBoundingClientRect()
                const lastStroke = strokes[strokes.length - 1]
                if (lastStroke) {
                  setStrokes([
                    ...strokes.slice(0, -1),
                    {
                      ...lastStroke,
                      points: [
                        ...lastStroke.points,
                        { x: e.clientX - rect.left, y: e.clientY - rect.top },
                      ],
                    },
                  ])
                }
              }}
              onMouseUp={() => setIsDrawing(false)}
              onMouseLeave={() => setIsDrawing(false)}
            />
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={undo} disabled={!canUndo}>
                Undo
              </Button>
              <Button variant="outline" size="sm" onClick={clear}>
                Clear
              </Button>
            </div>
          </div>
        )}

        {activeTab === "type" && (
          <div className="space-y-3">
            <Input
              placeholder="Type your signature..."
              value={typedText}
              onChange={(e) => setTypedText(e.target.value)}
              className="text-2xl font-serif italic"
            />
            {typedText && (
              <div className="border rounded p-4 bg-white text-center">
                <span className="text-4xl font-serif italic">{typedText}</span>
              </div>
            )}
          </div>
        )}

        {activeTab === "upload" && (
          <div className="space-y-3">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleImageUpload}
            />
            <Button
              variant="outline"
              onClick={() => fileInputRef.current?.click()}
            >
              Choose Image
            </Button>
            {imagePreview && (
              <div className="border rounded p-4 bg-white flex justify-center">
                <img
                  src={imagePreview}
                  alt="Signature preview"
                  className="max-h-24 object-contain"
                />
              </div>
            )}
          </div>
        )}

        <div className="flex justify-end gap-2 pt-4">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleSave}>Save Signature</Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

interface StampPickerDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function StampPickerDialog({
  open,
  onOpenChange,
}: StampPickerDialogProps) {
  const actions = useSignPdfStore((s) => s.actions)

  const handleStampSelect = useCallback(
    (stamp: StampConfig) => {
      actions.placeField({
        type: "stamp",
        pageIndex: 0,
        x: 200,
        y: 200,
        width: 150,
        height: 60,
        rotation: 0,
        value: stamp.label,
        appearance: { color: stamp.color, opacity: 1, scale: 1, rotation: 0, borderWidth: 2, borderColor: stamp.borderColor, shadowEnabled: false, transparentBackground: true },
        locked: false,
      })
      onOpenChange(false)
    },
    [actions, onOpenChange]
  )

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Choose Stamp</DialogTitle>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-3">
          {STAMP_CONFIGS.map((stamp) => (
            <button
              key={stamp.type}
              className={cn(
                "border-2 rounded-lg p-4 text-left hover:border-primary transition-colors",
                stamp.type === "approved" && "border-green-500 text-green-700",
                stamp.type === "rejected" && "border-red-500 text-red-700",
                stamp.type === "draft" && "border-yellow-500 text-yellow-700",
                stamp.type === "confidential" && "border-red-500 text-red-700",
                stamp.type === "paid" && "border-green-500 text-green-700",
                stamp.type === "received" && "border-blue-500 text-blue-700",
                stamp.type === "reviewed" && "border-purple-500 text-purple-700"
              )}
              onClick={() => handleStampSelect(stamp)}
            >
              <div className="text-lg font-bold">{stamp.label}</div>
            </button>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  )
}
