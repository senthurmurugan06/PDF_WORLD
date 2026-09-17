import { useState } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogClose } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useEditPDFStore } from "./store"

interface TextCommentModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  variant?: "comment" | "callout" | "arrowComment"
}

export function TextCommentModal({ open, onOpenChange, variant = "comment" }: TextCommentModalProps) {
  const [text, setText] = useState("")
  const { actions: { setPendingAnnotation } } = useEditPDFStore()

  const handleApply = () => {
    if (!text.trim()) return
    setPendingAnnotation({
      type: variant,
      text: text.trim(),
    })
    onOpenChange(false)
    setText("")
  }

  const title = variant === "callout" ? "Add Callout" : variant === "arrowComment" ? "Add Arrow Comment" : "Add Text Comment"
  const placeholder = variant === "callout" ? "Enter callout text..." : variant === "arrowComment" ? "Enter arrow comment..." : "Enter comment..."
  const label = variant === "callout" ? "Callout Text" : variant === "arrowComment" ? "Comment Text" : "Comment Text"

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[380px]">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 mt-4">
          <div className="space-y-2">
            <Label className="text-xs font-semibold">{label}</Label>
            <Input
              placeholder={placeholder}
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={200}
            />
          </div>
          <p className="text-xs text-muted-foreground">
            Click on the canvas to place the {variant === "callout" ? "callout" : variant === "arrowComment" ? "arrow comment" : "comment"}.
          </p>
        </div>

        <DialogFooter className="mt-6">
          <DialogClose asChild>
            <Button variant="outline">Cancel</Button>
          </DialogClose>
          <Button onClick={handleApply} disabled={!text.trim()}>
            Add {variant === "callout" ? "Callout" : variant === "arrowComment" ? "Arrow Comment" : "Comment"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
