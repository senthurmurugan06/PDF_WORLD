import { useState } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogClose } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useEditPDFStore } from "./store"
import { STAMP_PRESETS } from "./types"
import type { StampType } from "./types"

interface StampModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

const stampIcons: Record<StampType, string> = {
  approved: "✅",
  rejected: "❌",
  confidential: "🔒",
  draft: "📝",
  paid: "💰",
  received: "📩",
  custom: "🏷️",
}

export function StampModal({ open, onOpenChange }: StampModalProps) {
  const [selectedStamp, setSelectedStamp] = useState<StampType>("approved")
  const [customText, setCustomText] = useState("")
  const [customColor, setCustomColor] = useState("#000000")
  const { actions: { setPendingStamp } } = useEditPDFStore()

  const handleApply = () => {
    const preset = STAMP_PRESETS[selectedStamp]
    const text = selectedStamp === "custom" ? customText || "CUSTOM" : preset.text
    const color = selectedStamp === "custom" ? customColor : preset.color
    const bgColor = selectedStamp === "custom" ? "#ffffff" : preset.bgColor

    setPendingStamp({ text, color, bgColor, type: selectedStamp })
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[420px]">
        <DialogHeader>
          <DialogTitle>Add Stamp</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 mt-4">
          <div className="grid grid-cols-3 gap-2">
            {(Object.keys(STAMP_PRESETS) as StampType[]).filter(s => s !== "custom").map((stamp) => (
              <button
                key={stamp}
                onClick={() => setSelectedStamp(stamp)}
                className={`flex flex-col items-center gap-1.5 p-3 rounded-lg border-2 transition-all ${
                  selectedStamp === stamp
                    ? "border-primary bg-primary/5 shadow-sm"
                    : "border-border hover:border-primary/30 hover:bg-muted/30"
                }`}
              >
                <span className="text-lg">{stampIcons[stamp]}</span>
                <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  {STAMP_PRESETS[stamp].text}
                </span>
              </button>
            ))}
            <button
              onClick={() => setSelectedStamp("custom")}
              className={`flex flex-col items-center gap-1.5 p-3 rounded-lg border-2 transition-all ${
                selectedStamp === "custom"
                  ? "border-primary bg-primary/5 shadow-sm"
                  : "border-border hover:border-primary/30 hover:bg-muted/30"
              }`}
            >
              <span className="text-lg">{stampIcons.custom}</span>
              <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                Custom
              </span>
            </button>
          </div>

          {selectedStamp === "custom" && (
            <div className="space-y-3 p-3 bg-muted/20 rounded-lg border">
              <div className="space-y-2">
                <Label className="text-xs font-semibold">Stamp Text</Label>
                <Input
                  placeholder="Enter stamp text..."
                  value={customText}
                  onChange={(e) => setCustomText(e.target.value)}
                  maxLength={20}
                />
              </div>
              <div className="space-y-2">
                <Label className="text-xs font-semibold">Color</Label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={customColor}
                    onChange={(e) => setCustomColor(e.target.value)}
                    className="w-8 h-8 rounded border p-0 cursor-pointer"
                  />
                  <span className="text-xs font-mono text-muted-foreground uppercase">
                    {customColor}
                  </span>
                </div>
              </div>
            </div>
          )}

          <div className="bg-muted/10 rounded-lg p-3 border">
            <p className="text-xs text-muted-foreground text-center">
              Preview: The stamp will be placed at the center of the current page.
            </p>
          </div>
        </div>

        <DialogFooter className="mt-6">
          <DialogClose asChild>
            <Button variant="outline">Cancel</Button>
          </DialogClose>
          <Button
            onClick={handleApply}
            disabled={selectedStamp === "custom" && !customText.trim()}
          >
            Add Stamp
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
