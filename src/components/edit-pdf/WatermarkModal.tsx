import { useState } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogClose } from "@/components/ui/dialog"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useEditPDFStore } from "./store"
import { Sparkles } from "lucide-react"

interface WatermarkModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function WatermarkModal({ open, onOpenChange }: WatermarkModalProps) {
  const [activeTab, setActiveTab] = useState<string>("text")
  const [watermarkText, setWatermarkText] = useState<string>("CONFIDENTIAL")
  const [color, setColor] = useState<string>("#cccccc")
  const [opacity, setOpacity] = useState<number>(0.2)
  const [rotation, setRotation] = useState<number>(-45)
  const [fontSize, setFontSize] = useState<number>(64)
  const [applyToAll, setApplyToAll] = useState<boolean>(true)
  
  const { pages, currentPage, pageCanvases, actions: { savePageCanvas } } = useEditPDFStore()

  const handleApply = () => {
    const watermarkId = `watermark-${Date.now()}`
    
    const watermarkObj = {
      type: "i-text",
      version: "6.0.0-beta.7",
      originX: "center",
      originY: "center",
      left: 300,
      top: 400,
      width: 400,
      height: fontSize + 10,
      fill: color,
      stroke: null,
      strokeWidth: 1,
      strokeDashArray: null,
      strokeLineCap: "butt",
      strokeDashOffset: 0,
      strokeLineJoin: "miter",
      strokeUniform: false,
      strokeMiterLimit: 4,
      scaleX: 1,
      scaleY: 1,
      angle: rotation,
      flipX: false,
      flipY: false,
      opacity: opacity,
      shadow: null,
      visible: true,
      backgroundColor: "",
      fillRule: "nonzero",
      paintFirst: "fill",
      globalCompositeOperation: "source-over",
      text: watermarkText,
      fontSize: fontSize,
      fontWeight: "bold",
      fontFamily: "Helvetica",
      fontStyle: "normal",
      lineHeight: 1.16,
      underline: false,
      overline: false,
      linethrough: false,
      textAlign: "center",
      textBackgroundColor: "",
      charSpacing: 0,
      styles: [],
      id: watermarkId,
      selectable: true,
      evented: true
    }

    const targetPages = applyToAll ? pages : [pages[currentPage - 1]]

    targetPages.forEach((pageDesc) => {
      const existingCanvasState = pageCanvases[pageDesc.id]
      
      let newCanvasState: any = { objects: [] }
      
      if (existingCanvasState) {
        newCanvasState = JSON.parse(JSON.stringify(existingCanvasState))
        if (!newCanvasState.objects) newCanvasState.objects = []
        newCanvasState.objects.push(watermarkObj)
      } else {
        newCanvasState.objects.push(watermarkObj)
      }
      
      savePageCanvas(pageDesc.id, newCanvasState)
    })

    const current = useEditPDFStore.getState().currentPage
    useEditPDFStore.getState().actions.setCurrentPage(current)

    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[420px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-primary" /> Add Watermark
          </DialogTitle>
        </DialogHeader>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full mt-4">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="text">Text Watermark</TabsTrigger>
            <TabsTrigger value="image" disabled>Image Watermark</TabsTrigger>
          </TabsList>

          <TabsContent value="text" className="space-y-4 pt-4">
            <div className="space-y-2">
              <Label htmlFor="wm-text">Watermark Text</Label>
              <Input 
                id="wm-text"
                placeholder="CONFIDENTIAL, DRAFT, COPY..."
                value={watermarkText}
                onChange={(e) => setWatermarkText(e.target.value)}
                maxLength={30}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="wm-color">Color</Label>
                <div className="flex items-center gap-2">
                  <Input 
                    id="wm-color"
                    type="color"
                    className="w-10 h-10 p-0 cursor-pointer border rounded-md"
                    value={color}
                    onChange={(e) => setColor(e.target.value)}
                  />
                  <span className="text-xs uppercase font-mono text-muted-foreground">{color}</span>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="wm-font">Font Size</Label>
                <Input 
                  id="wm-font"
                  type="number"
                  min={12}
                  max={120}
                  value={fontSize}
                  onChange={(e) => setFontSize(parseInt(e.target.value) || 24)}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label className="text-xs font-semibold">Opacity ({Math.round(opacity * 100)}%)</Label>
              <input
                type="range"
                min={0.05}
                max={0.9}
                step={0.05}
                value={opacity}
                onChange={(e) => setOpacity(parseFloat(e.target.value))}
                className="w-full accent-primary h-1 bg-muted rounded-lg appearance-none cursor-pointer"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-xs font-semibold">Rotation ({rotation}°)</Label>
              <input
                type="range"
                min={-90}
                max={90}
                step={5}
                value={rotation}
                onChange={(e) => setRotation(parseInt(e.target.value))}
                className="w-full accent-primary h-1 bg-muted rounded-lg appearance-none cursor-pointer"
              />
            </div>

            <div className="pt-2 flex items-center justify-between border-t">
              <Label htmlFor="apply-all" className="cursor-pointer">Apply to all pages</Label>
              <input
                id="apply-all"
                type="checkbox"
                checked={applyToAll}
                onChange={(e) => setApplyToAll(e.target.checked)}
                className="w-4 h-4 text-primary rounded border-gray-300 focus:ring-primary cursor-pointer"
              />
            </div>
          </TabsContent>
        </Tabs>

        <DialogFooter className="mt-6">
          <DialogClose asChild>
            <Button variant="outline">Cancel</Button>
          </DialogClose>
          <Button onClick={handleApply}>Apply Watermark</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
