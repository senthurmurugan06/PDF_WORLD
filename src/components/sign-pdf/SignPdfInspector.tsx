import { useCallback } from "react"
import { useShallow } from "zustand/react/shallow"
import { useSignPdfStore } from "@/store/signPdfStore"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { ScrollArea } from "@/components/ui/scroll-area"
import { cn } from "@/lib/utils"
import {
  Lock,
  Unlock,
  RotateCw,
  Copy,
  Trash2,
  ArrowUp,
  ArrowDown,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignCenterVertical,
} from "lucide-react"
import type { SignExportSettings } from "@/types/signPdf"

export function SignPdfInspector() {
  const {
    placedFields,
    selectedFieldId,
    exportSettings,
    currentSignerName,
    actions,
  } = useSignPdfStore(useShallow((s) => ({
    placedFields: s.placedFields,
    selectedFieldId: s.selectedFieldId,
    exportSettings: s.exportSettings,
    currentSignerName: s.currentSignerName,
    actions: s.actions,
  })))

  const selectedField = placedFields.find((f) => f.id === selectedFieldId)

  const handleExportChange = useCallback(
    (updates: Partial<SignExportSettings>) => {
      actions.setExportSettings(updates)
    },
    [actions]
  )

  return (
    <ScrollArea className="h-full">
      <div className="p-3 space-y-4">
        <div>
          <h3 className="text-sm font-medium mb-2">Signer</h3>
          <Input
            placeholder="Your name"
            value={currentSignerName}
            onChange={(e) => actions.setCurrentSignerName(e.target.value)}
          />
        </div>

        <div>
          <h3 className="text-sm font-medium mb-2">Export Settings</h3>
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label className="text-xs">Flatten Signatures</Label>
              <input
                type="checkbox"
                checked={exportSettings.flattenSignatures}
                onChange={(e) => handleExportChange({ flattenSignatures: e.target.checked })}
                className="h-4 w-4"
              />
            </div>
            <div className="flex items-center justify-between">
              <Label className="text-xs">Preserve Metadata</Label>
              <input
                type="checkbox"
                checked={exportSettings.preserveMetadata}
                onChange={(e) =>
                  handleExportChange({ preserveMetadata: e.target.checked })
                }
                className="h-4 w-4"
              />
            </div>
            <div className="flex items-center justify-between">
              <Label className="text-xs">Custom File Name</Label>
              <input
                type="checkbox"
                checked={!!exportSettings.customFileName}
                onChange={(e) =>
                  handleExportChange({
                    customFileName: e.target.checked ? "signed" : "",
                  })
                }
                className="h-4 w-4"
              />
            </div>
            {exportSettings.customFileName && (
              <Input
                placeholder="File name"
                value={exportSettings.customFileName}
                onChange={(e) =>
                  handleExportChange({ customFileName: e.target.value })
                }
              />
            )}
          </div>
        </div>

        {selectedField && (
          <div>
            <h3 className="text-sm font-medium mb-2">Selected Field</h3>
            <div className="space-y-2">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Label className="text-xs">X</Label>
                  <Input
                    type="number"
                    value={Math.round(selectedField.x)}
                    onChange={(e) =>
                      actions.updateField(selectedField.id, {
                        x: Number(e.target.value),
                      })
                    }
                  />
                </div>
                <div>
                  <Label className="text-xs">Y</Label>
                  <Input
                    type="number"
                    value={Math.round(selectedField.y)}
                    onChange={(e) =>
                      actions.updateField(selectedField.id, {
                        y: Number(e.target.value),
                      })
                    }
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Label className="text-xs">Width</Label>
                  <Input
                    type="number"
                    value={Math.round(selectedField.width)}
                    onChange={(e) =>
                      actions.resizeField(
                        selectedField.id,
                        Number(e.target.value),
                        selectedField.height
                      )
                    }
                  />
                </div>
                <div>
                  <Label className="text-xs">Height</Label>
                  <Input
                    type="number"
                    value={Math.round(selectedField.height)}
                    onChange={(e) =>
                      actions.resizeField(
                        selectedField.id,
                        selectedField.width,
                        Number(e.target.value)
                      )
                    }
                  />
                </div>
              </div>
              <div className="flex gap-1">
                <Button
                  variant="outline"
                  size="icon"
                  className="h-7 w-7"
                  onClick={() =>
                    actions.rotateField(
                      selectedField.id,
                      selectedField.rotation + 90
                    )
                  }
                >
                  <RotateCw className="h-3 w-3" />
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  className="h-7 w-7"
                  onClick={() =>
                    actions.duplicateField(selectedField.id)
                  }
                >
                  <Copy className="h-3 w-3" />
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  className="h-7 w-7"
                  onClick={() =>
                    actions.lockField(selectedField.id, !selectedField.locked)
                  }
                >
                  {selectedField.locked ? (
                    <Lock className="h-3 w-3" />
                  ) : (
                    <Unlock className="h-3 w-3" />
                  )}
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  className="h-7 w-7 text-destructive"
                  onClick={() => actions.deleteField(selectedField.id)}
                >
                  <Trash2 className="h-3 w-3" />
                </Button>
              </div>
              <div className="flex gap-1">
                <Button
                  variant="outline"
                  size="icon"
                  className="h-7 w-7"
                  onClick={() => actions.alignField(selectedField.id, "left")}
                >
                  <AlignLeft className="h-3 w-3" />
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  className="h-7 w-7"
                  onClick={() => actions.alignField(selectedField.id, "center")}
                >
                  <AlignCenter className="h-3 w-3" />
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  className="h-7 w-7"
                  onClick={() => actions.alignField(selectedField.id, "right")}
                >
                  <AlignRight className="h-3 w-3" />
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  className="h-7 w-7"
                  onClick={() => actions.alignField(selectedField.id, "top")}
                >
                  <ArrowUp className="h-3 w-3" />
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  className="h-7 w-7"
                  onClick={() => actions.alignField(selectedField.id, "middle")}
                >
                  <AlignCenterVertical className="h-3 w-3" />
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  className="h-7 w-7"
                  onClick={() => actions.alignField(selectedField.id, "bottom")}
                >
                  <ArrowDown className="h-3 w-3" />
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
    </ScrollArea>
  )
}

export function SignPdfSignatureLibrary() {
  const {
    savedSignatures,
    actions,
    selectedFileId,
    files,
  } = useSignPdfStore(useShallow((s) => ({
    savedSignatures: s.savedSignatures,
    actions: s.actions,
    selectedFileId: s.selectedFileId,
    files: s.files,
  })))

  const selectedFile = files.find((f) => f.id === selectedFileId)

  const handlePlaceSavedSignature = useCallback((sig: typeof savedSignatures[number]) => {
    if (!selectedFile) return
    actions.placeField({
      type: "signature",
      pageIndex: (selectedFile.currentPage || 1) - 1,
      x: 100,
      y: 100,
      width: 200,
      height: 80,
      rotation: 0,
      value: sig.name,
      imageDataUrl: sig.imageDataUrl,
      appearance: { color: "#000", opacity: 1, scale: 1, rotation: 0, borderWidth: 0, borderColor: "#000", shadowEnabled: false, transparentBackground: true },
      locked: false,
      signerName: "User",
    })
  }, [actions, selectedFile])

  return (
    <ScrollArea className="h-full">
      <div className="p-3 space-y-2">
        {savedSignatures.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-4">
            No saved signatures
          </p>
        ) : (
          savedSignatures.map((sig) => (
            <div
              key={sig.id}
              className={cn(
                "border rounded p-2 bg-white flex items-center gap-2 transition-colors",
                selectedFile ? "cursor-pointer hover:bg-muted hover:border-primary" : "opacity-50"
              )}
              onClick={() => handlePlaceSavedSignature(sig)}
              title={selectedFile ? "Click to place on current page" : "Load a PDF first"}
            >
              <img
                src={sig.imageDataUrl}
                alt={sig.name}
                className="h-8 object-contain"
              />
              <div className="flex-1 min-w-0">
                <div className="text-xs font-medium truncate">{sig.name}</div>
                <div className="text-[10px] text-muted-foreground">
                  {sig.mode}
                </div>
              </div>
              <Button
                variant="ghost"
                size="icon"
                className="h-6 w-6"
                onClick={(e) => { e.stopPropagation(); actions.deleteSignature(sig.id) }}
              >
                <Trash2 className="h-3 w-3" />
              </Button>
            </div>
          ))
        )}
      </div>
    </ScrollArea>
  )
}

export function SignPdfStampLibrary() {
  const {
    actions,
    selectedFileId,
    files,
  } = useSignPdfStore(useShallow((s) => ({
    actions: s.actions,
    selectedFileId: s.selectedFileId,
    files: s.files,
  })))

  const selectedFile = files.find((f) => f.id === selectedFileId)

  const stamps = [
    { type: "approved" as const, label: "APPROVED", color: "text-green-600 border-green-600" },
    { type: "rejected" as const, label: "REJECTED", color: "text-red-600 border-red-600" },
    { type: "draft" as const, label: "DRAFT", color: "text-yellow-600 border-yellow-600" },
    { type: "confidential" as const, label: "CONFIDENTIAL", color: "text-red-700 border-red-700" },
    { type: "paid" as const, label: "PAID", color: "text-green-700 border-green-700" },
    { type: "received" as const, label: "RECEIVED", color: "text-blue-600 border-blue-600" },
    { type: "reviewed" as const, label: "REVIEWED", color: "text-purple-600 border-purple-600" },
  ]

  return (
    <ScrollArea className="h-full">
      <div className="p-3 space-y-2">
        {stamps.map((stamp) => (
          <button
            key={stamp.type}
            className={cn(
              "w-full border-2 rounded p-3 text-center font-bold text-sm transition-colors hover:bg-muted",
              !selectedFile && "opacity-50 cursor-not-allowed",
              stamp.color
            )}
            disabled={!selectedFile}
            onClick={() => {
              if (!selectedFile) return
              actions.placeField({
                type: "stamp",
                pageIndex: (selectedFile.currentPage || 1) - 1,
                x: 100,
                y: 100,
                width: 150,
                height: 60,
                rotation: 0,
                value: stamp.label,
                appearance: { color: "#000", opacity: 1, scale: 1, rotation: 0, borderWidth: 2, borderColor: "#000", shadowEnabled: false, transparentBackground: true },
                locked: false,
              })
            }}
          >
            {stamp.label}
          </button>
        ))}
      </div>
    </ScrollArea>
  )
}
