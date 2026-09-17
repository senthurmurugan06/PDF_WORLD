// ============================================================
// Scan to PDF - Image Editor Component
// ============================================================

import { useState, useCallback, useEffect } from "react"
import {
  RotateCcw,
  RotateCw,
  FlipHorizontal,
  FlipVertical,
  Crop,
  Wand2,
  Sun,
  Contrast,
  Droplets,
  Eye,
  X,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Slider } from "@/components/ui/slider"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Separator } from "@/components/ui/separator"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { useScanPdf } from "@/hooks/useScanPdf"
import { useImageProcessing } from "@/hooks/useImageProcessing"
import { useScanPdfStore } from "@/store/scanPdfStore"
import { IMAGE_FILTER_OPTIONS } from "@/types/scanToPdf"
import type { ImageFilter, EnhancementSettings } from "@/types/scanToPdf"

interface ScanPdfImageEditorProps {
  isVisible: boolean
  onClose: () => void
}

export function ScanPdfImageEditor({
  isVisible,
  onClose,
}: ScanPdfImageEditorProps) {
  const { activePage, hasPages: _hasPages } = useScanPdf()
  const { applyEnhancement: _applyEnhancement, applyFilter, autoCrop, rotateImage, flipImage } =
    useImageProcessing()
  const updatePageEnhancement = useScanPdfStore(
    (s) => s.actions.updatePageEnhancement
  )

  const [enhancement, setEnhancement] = useState<EnhancementSettings>(
    activePage?.enhancement ?? {
      brightness: 0,
      contrast: 0,
      saturation: 0,
      sharpness: 0,
      denoise: 0,
      filter: "none",
    }
  )

  // Sync local enhancement state when active page changes
  useEffect(() => {
    if (activePage && activePage.id) {
      setEnhancement(activePage.enhancement)
    }
  }, [activePage?.id, activePage?.enhancement])

  const updateEnhancement = useCallback(
    (patch: Partial<EnhancementSettings>) => {
      const newEnhancement = { ...enhancement, ...patch }
      setEnhancement(newEnhancement)
      if (activePage) {
        updatePageEnhancement(activePage.id, newEnhancement)
      }
    },
    [activePage, enhancement, updatePageEnhancement]
  )

  if (!isVisible || !activePage) return null

  return (
    <div className="w-72 border-l border-border bg-background flex flex-col">
      {/* Header */}
      <div className="p-3 border-b border-border flex items-center justify-between">
        <h3 className="text-sm font-semibold">Image Editor</h3>
        <Button variant="ghost" size="icon" className="w-6 h-6" onClick={onClose}>
          <X className="w-4 h-4" />
        </Button>
      </div>

      <ScrollArea className="flex-1 p-3 space-y-4">
        {/* Quick Actions */}
        <div>
          <label className="text-xs font-medium text-muted-foreground mb-2 block">
            Quick Actions
          </label>
          <div className="grid grid-cols-4 gap-1">
            <Button
              variant="outline"
              size="icon"
              className="h-9"
              onClick={() => rotateImage(activePage.id, -90)}
            >
              <RotateCcw className="w-4 h-4" />
            </Button>
            <Button
              variant="outline"
              size="icon"
              className="h-9"
              onClick={() => rotateImage(activePage.id, 90)}
            >
              <RotateCw className="w-4 h-4" />
            </Button>
            <Button
              variant="outline"
              size="icon"
              className="h-9"
              onClick={() => flipImage(activePage.id, true)}
            >
              <FlipHorizontal className="w-4 h-4" />
            </Button>
            <Button
              variant="outline"
              size="icon"
              className="h-9"
              onClick={() => flipImage(activePage.id, false)}
            >
              <FlipVertical className="w-4 h-4" />
            </Button>
            <Button
              variant="outline"
              size="icon"
              className="h-9 col-span-2"
              onClick={() => autoCrop(activePage.id)}
            >
              <Crop className="w-4 h-4 mr-1" />
              <span className="text-xs">Auto Crop</span>
            </Button>
          </div>
        </div>

        <Separator />

        {/* Filters */}
        <div>
          <label className="text-xs font-medium text-muted-foreground mb-2 block">
            Filter
          </label>
          <Select
            value={enhancement.filter}
            onValueChange={(v) => {
              updateEnhancement({ filter: v as ImageFilter })
              applyFilter(activePage.id, v as ImageFilter)
            }}
          >
            <SelectTrigger className="h-9">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {IMAGE_FILTER_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <Separator />

        {/* Adjustments */}
        <div className="space-y-3">
          <label className="text-xs font-medium text-muted-foreground block">
            Adjustments
          </label>

          {/* Brightness */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs flex items-center gap-1">
                <Sun className="w-3 h-3" /> Brightness
              </span>
              <span className="text-xs text-muted-foreground">
                {enhancement.brightness}
              </span>
            </div>
            <Slider
              value={[enhancement.brightness]}
              min={-100}
              max={100}
              step={1}
              onValueChange={([v]) => updateEnhancement({ brightness: v })}
            />
          </div>

          {/* Contrast */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs flex items-center gap-1">
                <Contrast className="w-3 h-3" /> Contrast
              </span>
              <span className="text-xs text-muted-foreground">
                {enhancement.contrast}
              </span>
            </div>
            <Slider
              value={[enhancement.contrast]}
              min={-100}
              max={100}
              step={1}
              onValueChange={([v]) => updateEnhancement({ contrast: v })}
            />
          </div>

          {/* Saturation */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs flex items-center gap-1">
                <Droplets className="w-3 h-3" /> Saturation
              </span>
              <span className="text-xs text-muted-foreground">
                {enhancement.saturation}
              </span>
            </div>
            <Slider
              value={[enhancement.saturation]}
              min={-100}
              max={100}
              step={1}
              onValueChange={([v]) => updateEnhancement({ saturation: v })}
            />
          </div>

          {/* Sharpness */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs flex items-center gap-1">
                <Wand2 className="w-3 h-3" /> Sharpness
              </span>
              <span className="text-xs text-muted-foreground">
                {enhancement.sharpness}
              </span>
            </div>
            <Slider
              value={[enhancement.sharpness]}
              min={0}
              max={100}
              step={1}
              onValueChange={([v]) => updateEnhancement({ sharpness: v })}
            />
          </div>

          {/* Denoise */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs flex items-center gap-1">
                <Eye className="w-3 h-3" /> Denoise
              </span>
              <span className="text-xs text-muted-foreground">
                {enhancement.denoise}
              </span>
            </div>
            <Slider
              value={[enhancement.denoise]}
              min={0}
              max={100}
              step={1}
              onValueChange={([v]) => updateEnhancement({ denoise: v })}
            />
          </div>
        </div>
      </ScrollArea>
    </div>
  )
}
