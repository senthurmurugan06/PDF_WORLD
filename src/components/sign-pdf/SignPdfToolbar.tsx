import React, { useCallback } from "react"
import { useShallow } from "zustand/react/shallow"
import { useSignPdfStore } from "@/store/signPdfStore"
import { Button } from "@/components/ui/button"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import {
  MousePointerClick,
  Stamp,
  Type,
  Undo2,
  Redo2,
  Trash2,
  FileSignature,
  Settings,
  PanelLeftOpen,
  PanelRightOpen,
} from "lucide-react"
import type { SignToolbarTool } from "@/types/signPdf"
import { cn } from "@/lib/utils"

const tools: { id: SignToolbarTool; label: string; icon: React.ElementType; category: "annotate" | "sign" | "stamp" | "utility" }[] = [
  { id: "select", label: "Select", icon: MousePointerClick, category: "utility" },
  { id: "signature", label: "Signature", icon: FileSignature, category: "sign" },
  { id: "initials", label: "Initials", icon: Type, category: "sign" },
  { id: "date", label: "Date", icon: Type, category: "sign" },
  { id: "text", label: "Text", icon: Type, category: "annotate" },
  { id: "checkbox", label: "Checkbox", icon: MousePointerClick, category: "annotate" },
  { id: "stamp", label: "Stamp", icon: Stamp, category: "stamp" },
]

export interface SignPdfToolbarProps {
  onOpenSignatureCanvas?: () => void
  onOpenStampPicker?: () => void
  onOpenInspector?: () => void
}

export function SignPdfToolbar({
  onOpenSignatureCanvas,
  onOpenStampPicker,
  onOpenInspector,
}: SignPdfToolbarProps) {
  const {
    activeTool,
    undoStack,
    redoStack,
    selectedFieldId,
    isProcessing,
    actions,
  } = useSignPdfStore(useShallow((s) => ({
    activeTool: s.activeTool,
    undoStack: s.undoStack,
    redoStack: s.redoStack,
    selectedFieldId: s.selectedFieldId,
    isProcessing: s.isProcessing,
    actions: s.actions,
  })))

  const handleToolClick = useCallback(
    (toolId: SignToolbarTool) => {
      actions.setActiveTool(toolId)
      if (toolId === "signature") {
        onOpenSignatureCanvas?.()
      }
      if (toolId === "stamp") {
        onOpenStampPicker?.()
      }
    },
    [actions, onOpenSignatureCanvas, onOpenStampPicker]
  )

  const toolGroups = [
    { label: "Annotate", tools: tools.filter((t) => t.category === "annotate") },
    { label: "Sign", tools: tools.filter((t) => t.category === "sign") },
    { label: "Stamp", tools: tools.filter((t) => t.category === "stamp") },
  ]

  return (
    <TooltipProvider delayDuration={0}>
      <div className="flex items-center gap-1 border-b border-border bg-card px-3 py-2 overflow-x-auto">
        <div className="flex items-center gap-0.5 border-r border-border pr-2 mr-1">
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={actions.toggleLeftSidebar}
            title="Toggle Thumbnails"
          >
            <PanelLeftOpen className="h-4 w-4" />
          </Button>
        </div>

        {toolGroups.map((group) => (
          <div key={group.label} className="flex items-center gap-0.5 border-r border-border pr-2 mr-1">
            {group.tools.map((tool) => (
              <Tooltip key={tool.id}>
                <TooltipTrigger asChild>
                  <Button
                    variant={activeTool === tool.id ? "default" : "ghost"}
                    size="icon"
                    className={cn(
                      "h-8 w-8",
                      activeTool === tool.id && "bg-primary text-primary-foreground"
                    )}
                    onClick={() => handleToolClick(tool.id)}
                    disabled={isProcessing}
                  >
                    <tool.icon className="h-4 w-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="bottom">{tool.label}</TooltipContent>
              </Tooltip>
            ))}
          </div>
        ))}

        <div className="flex items-center gap-0.5 border-r border-border pr-2 mr-1">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                onClick={actions.undo}
                disabled={undoStack.length === 0 || isProcessing}
              >
                <Undo2 className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="bottom">Undo</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                onClick={actions.redo}
                disabled={redoStack.length === 0 || isProcessing}
              >
                <Redo2 className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="bottom">Redo</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                onClick={() => selectedFieldId && actions.deleteField(selectedFieldId)}
                disabled={!selectedFieldId || isProcessing}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="bottom">Delete Selected</TooltipContent>
          </Tooltip>
        </div>

        <div className="flex items-center gap-0.5 ml-auto">
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={onOpenInspector}
            disabled={isProcessing}
          >
            <Settings className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={actions.toggleRightSidebar}
          >
            <PanelRightOpen className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </TooltipProvider>
  )
}
