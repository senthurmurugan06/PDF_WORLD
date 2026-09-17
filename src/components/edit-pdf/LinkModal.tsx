import { useState } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogClose } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useEditPDFStore } from "./store"

interface LinkModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function LinkModal({ open, onOpenChange }: LinkModalProps) {
  const [url, setUrl] = useState("https://")
  const [openInNewTab, setOpenInNewTab] = useState(true)
  const { actions: { setPendingLink } } = useEditPDFStore()

  const handleApply = () => {
    if (!url.trim() || url === "https://") return
    setPendingLink({ url: url.trim(), openInNewTab })
    onOpenChange(false)
    setUrl("https://")
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[400px]">
        <DialogHeader>
          <DialogTitle>Insert Link</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 mt-4">
          <div className="space-y-2">
            <Label className="text-xs font-semibold">URL</Label>
            <Input
              placeholder="https://example.com"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              type="url"
            />
          </div>

          <div className="flex items-center gap-2">
            <input
              id="new-tab"
              type="checkbox"
              checked={openInNewTab}
              onChange={(e) => setOpenInNewTab(e.target.checked)}
              className="w-4 h-4 text-primary rounded border-gray-300 focus:ring-primary cursor-pointer"
            />
            <Label htmlFor="new-tab" className="text-xs font-semibold cursor-pointer">
              Open in new tab
            </Label>
          </div>

          <p className="text-xs text-muted-foreground">
            Click and drag on the canvas to define the link area.
          </p>
        </div>

        <DialogFooter className="mt-6">
          <DialogClose asChild>
            <Button variant="outline">Cancel</Button>
          </DialogClose>
          <Button onClick={handleApply} disabled={!url.trim() || url === "https://"}>
            Insert Link
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
