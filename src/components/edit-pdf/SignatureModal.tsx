import { useState, useRef, useEffect } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogClose } from "@/components/ui/dialog"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useEditPDFStore } from "./store"
import { Trash2 } from "lucide-react"

interface SignatureModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function SignatureModal({ open, onOpenChange }: SignatureModalProps) {
  const [activeTab, setActiveTab] = useState<string>("draw")
  const [typedName, setTypedName] = useState<string>("")
  const [selectedFont, setSelectedFont] = useState<string>("font-cursive-dancing")
  const [selectedColor, setSelectedColor] = useState<string>("#000000")
  
  // Drawing Canvas elements
  const drawCanvasRef = useRef<HTMLCanvasElement>(null)
  const isDrawingRef = useRef<boolean>(false)
  
  const { actions: { setPendingImage } } = useEditPDFStore()

  // Initialize Drawing Canvas
  useEffect(() => {
    if (activeTab !== "draw" || !drawCanvasRef.current) return
    const canvas = drawCanvasRef.current
    const ctx = canvas.getContext("2d")
    if (!ctx) return
    
    // Clear styling
    ctx.strokeStyle = selectedColor
    ctx.lineWidth = 3
    ctx.lineCap = "round"
    ctx.lineJoin = "round"
  }, [activeTab, open, selectedColor])

  // Canvas drawing handlers
  const startDrawing = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    isDrawingRef.current = true
    const canvas = drawCanvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext("2d")
    if (!ctx) return
    
    const rect = canvas.getBoundingClientRect()
    const x = ('touches' in e) ? e.touches[0].clientX - rect.left : e.clientX - rect.left
    const y = ('touches' in e) ? e.touches[0].clientY - rect.top : e.clientY - rect.top
    
    ctx.strokeStyle = selectedColor
    ctx.lineWidth = 3
    ctx.lineCap = "round"
    ctx.lineJoin = "round"
    ctx.beginPath()
    ctx.moveTo(x, y)
  }

  const draw = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return
    const canvas = drawCanvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext("2d")
    if (!ctx) return
    
    const rect = canvas.getBoundingClientRect()
    const x = ('touches' in e) ? e.touches[0].clientX - rect.left : e.clientX - rect.left
    const y = ('touches' in e) ? e.touches[0].clientY - rect.top : e.clientY - rect.top
    
    ctx.lineTo(x, y)
    ctx.stroke()
  }

  const stopDrawing = () => {
    isDrawingRef.current = false
  }

  const clearCanvas = () => {
    const canvas = drawCanvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext("2d")
    if (!ctx) return
    ctx.clearRect(0, 0, canvas.width, canvas.height)
  }

  // Handle image upload
  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    
    const reader = new FileReader()
    reader.onload = (event) => {
      if (event.target?.result) {
        setPendingImage(event.target.result as string)
        onOpenChange(false)
      }
    }
    reader.readAsDataURL(file)
  }

  // Handle signature confirmation
  const handleConfirm = () => {
    if (activeTab === "draw") {
      const canvas = drawCanvasRef.current
      if (!canvas) return
      
      // Check if canvas is empty before adding
      const dataUrl = canvas.toDataURL("image/png")
      setPendingImage(dataUrl)
      onOpenChange(false)
    } else if (activeTab === "type") {
      if (!typedName.trim()) return
      
      // Render text signature to a temporary canvas so we can treat it as a scaleable image
      const tempCanvas = document.createElement("canvas")
      tempCanvas.width = 400
      tempCanvas.height = 100
      const ctx = tempCanvas.getContext("2d")
      if (ctx) {
        // Keep background transparent (no fillRect)
        ctx.fillStyle = selectedColor
        let fontStyle = "32px 'Brush Script MT', cursive, sans-serif"
        if (selectedFont === "font-cursive-dancing") {
          fontStyle = "italic 36px Georgia, serif"
        } else if (selectedFont === "font-cursive-courier") {
          fontStyle = "bold 28px Courier, monospace"
        }
        ctx.font = fontStyle
        ctx.textAlign = "center"
        ctx.textBaseline = "middle"
        ctx.fillText(typedName, 200, 50)
        
        setPendingImage(tempCanvas.toDataURL("image/png"))
        onOpenChange(false)
      }
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[480px]">
        <DialogHeader>
          <DialogTitle>Add Signature</DialogTitle>
        </DialogHeader>
        
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full mt-4">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="draw">Draw</TabsTrigger>
            <TabsTrigger value="type">Type</TabsTrigger>
            <TabsTrigger value="upload">Upload</TabsTrigger>
          </TabsList>
          
          {/* Draw Signature */}
          <TabsContent value="draw" className="space-y-4 pt-4">
            <div className="border border-dashed rounded-lg bg-white shadow-sm relative flex items-center justify-center">
              <canvas
                ref={drawCanvasRef}
                width={430}
                height={180}
                className="cursor-crosshair w-full max-w-full rounded-lg bg-white"
                onMouseDown={startDrawing}
                onMouseMove={draw}
                onMouseUp={stopDrawing}
                onMouseLeave={stopDrawing}
                onTouchStart={startDrawing}
                onTouchMove={draw}
                onTouchEnd={stopDrawing}
              />
              <Button 
                variant="ghost" 
                size="icon" 
                onClick={clearCanvas} 
                className="absolute top-2 right-2 text-muted-foreground hover:text-foreground"
                title="Clear Signature"
              >
                <Trash2 className="w-4 h-4" />
              </Button>
            </div>
            
            {/* Color Selector */}
            <div className="flex items-center justify-between mt-2 px-1 bg-muted/10 p-2 rounded-lg border">
              <span className="text-xs font-semibold text-muted-foreground">Signature Color:</span>
              <div className="flex gap-3">
                {[
                  { name: 'Black', value: '#000000' },
                  { name: 'Blue', value: '#2563eb' },
                  { name: 'Red', value: '#dc2626' }
                ].map((color) => (
                  <button
                    key={color.value}
                    type="button"
                    onClick={() => setSelectedColor(color.value)}
                    className={`w-6 h-6 rounded-full border-2 transition-all flex items-center justify-center ${selectedColor === color.value ? 'border-primary scale-110 shadow-md ring-1 ring-ring/40' : 'border-transparent opacity-80 hover:opacity-100 hover:scale-105'}`}
                    style={{ backgroundColor: color.value }}
                    title={color.name}
                  />
                ))}
              </div>
            </div>
            
            <p className="text-center text-xs text-muted-foreground">Sign using your touchpad, mouse, or screen</p>
          </TabsContent>
          
          {/* Type Signature */}
          <TabsContent value="type" className="space-y-4 pt-4">
            <div className="space-y-2">
              <Label htmlFor="sig-name">Your Name</Label>
              <Input
                id="sig-name"
                placeholder="Type your signature name..."
                value={typedName}
                onChange={(e) => setTypedName(e.target.value)}
                maxLength={25}
              />
            </div>
            
            <div className="space-y-2">
              <Label>Select Signature Style</Label>
              <div className="grid grid-cols-3 gap-2">
                <Button 
                  variant={selectedFont === "font-cursive-dancing" ? "default" : "outline"} 
                  className="font-serif italic h-12"
                  onClick={() => setSelectedFont("font-cursive-dancing")}
                >
                  Georgia Style
                </Button>
                <Button 
                  variant={selectedFont === "font-cursive-brush" ? "default" : "outline"} 
                  className="font-mono h-12 font-semibold"
                  onClick={() => setSelectedFont("font-cursive-brush")}
                >
                  Brush Style
                </Button>
                <Button 
                  variant={selectedFont === "font-cursive-courier" ? "default" : "outline"} 
                  className="font-mono h-12"
                  onClick={() => setSelectedFont("font-cursive-courier")}
                >
                  Courier Style
                </Button>
              </div>
            </div>
            
            {/* Signature Color Selector for Typed Mode too */}
            <div className="flex items-center justify-between mt-2 px-1 bg-muted/10 p-2 rounded-lg border">
              <span className="text-xs font-semibold text-muted-foreground">Signature Color:</span>
              <div className="flex gap-3">
                {[
                  { name: 'Black', value: '#000000' },
                  { name: 'Blue', value: '#2563eb' },
                  { name: 'Red', value: '#dc2626' }
                ].map((color) => (
                  <button
                    key={color.value}
                    type="button"
                    onClick={() => setSelectedColor(color.value)}
                    className={`w-6 h-6 rounded-full border-2 transition-all flex items-center justify-center ${selectedColor === color.value ? 'border-primary scale-110 shadow-md ring-1 ring-ring/40' : 'border-transparent opacity-80 hover:opacity-100 hover:scale-105'}`}
                    style={{ backgroundColor: color.value }}
                    title={color.name}
                  />
                ))}
              </div>
            </div>
            
            {typedName && (
              <div className="border rounded-lg p-4 bg-muted/10 h-24 flex items-center justify-center">
                <span 
                  className={`text-3xl font-medium tracking-wide ${
                    selectedFont === "font-cursive-dancing" ? "font-serif italic" : 
                    selectedFont === "font-cursive-brush" ? "font-mono font-bold" : "font-mono"
                  }`}
                  style={{ color: selectedColor }}
                >
                  {typedName}
                </span>
              </div>
            )}
          </TabsContent>
          
          {/* Upload Signature */}
          <TabsContent value="upload" className="space-y-4 pt-4">
            <div className="border border-dashed rounded-lg bg-muted/20 p-8 text-center flex flex-col items-center justify-center gap-3">
              <Label 
                htmlFor="sig-upload" 
                className="cursor-pointer bg-primary hover:bg-primary/90 text-primary-foreground px-4 py-2 rounded-md font-semibold text-sm transition-all"
              >
                Choose Signature Image
              </Label>
              <input
                id="sig-upload"
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleImageUpload}
              />
              <span className="text-xs text-muted-foreground">PNG, JPG or SVG formats (Recommended Transparent PNG)</span>
            </div>
          </TabsContent>
        </Tabs>
        
        <DialogFooter className="mt-6">
          <DialogClose asChild>
            <Button variant="outline">Cancel</Button>
          </DialogClose>
          {activeTab !== "upload" && (
            <Button onClick={handleConfirm} disabled={activeTab === "type" && !typedName.trim()}>
              Add Signature
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
