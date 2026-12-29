import { useCallback, useState, useEffect, useRef } from "react"
import { useShallow } from "zustand/react/shallow"
import { useSignPdfStore } from "@/store/signPdfStore"
import { syncSelectionToStore } from "@/lib/toolFileSeeding"
import { usePdfSigning } from "@/hooks/sign-pdf/usePdfSigning"
import { pdfjsLib } from "@/lib/pdfjs"
import { cn } from "@/lib/utils"
import { SignPdfToolbar } from "./SignPdfToolbar"
import { SignPdfThumbnailSidebar } from "./SignPdfViewer"
import { SignPdfInspector, SignPdfSignatureLibrary, SignPdfStampLibrary } from "./SignPdfInspector"
import { SignPdfProgress } from "./SignPdfProgress"
import { SignatureCanvasDialog, StampPickerDialog } from "./SignPdfDialogs"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  FileSignature,
  Stamp,
  Upload,
  Loader2,
  X,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  Eye,
} from "lucide-react"
import type { PlacedField, SignToolbarTool, SignPdfFileInfo } from "@/types/signPdf"
import { DEFAULT_FIELD_DEFAULTS } from "@/types/signPdf"

interface SignPdfWorkspaceProps {
  files?: File[]
  onCancel?: () => void
}

function formatDate(): string {
  return new Date().toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  })
}

export function SignPdfWorkspace({ files: initialFiles }: SignPdfWorkspaceProps) {
  const [showSignatureCanvas, setShowSignatureCanvas] = useState(false)
  const [showStampPicker, setShowStampPicker] = useState(false)
  const [showPreview, setShowPreview] = useState(false)
  const [rightTab, setRightTab] = useState<"inspector" | "signatures" | "stamps">("inspector")
  const filesAddedRef = useRef(false)

  const {
    files,
    selectedFileId,
    showLeftSidebar,
    showRightSidebar,
    isProcessing,
    currentMessage,
    activeTool,
    placedFields,
    selectedFieldId,
    actions,
  } = useSignPdfStore(useShallow((s) => ({
    files: s.files,
    selectedFileId: s.selectedFileId,
    showLeftSidebar: s.showLeftSidebar,
    showRightSidebar: s.showRightSidebar,
    isProcessing: s.isProcessing,
    currentMessage: s.currentMessage,
    activeTool: s.activeTool,
    placedFields: s.placedFields,
    selectedFieldId: s.selectedFieldId,
    actions: s.actions,
  })))

  const { addFiles, startSigning, cancelSigning, downloadAll } = usePdfSigning()

  useEffect(() => {
    if (!initialFiles || initialFiles.length === 0) return
    const state = useSignPdfStore.getState()
    // Replace stale files from a previous session; no-op when the
    // store already holds exactly this selection.
    if (syncSelectionToStore(initialFiles, state.files, state.actions.clearFiles, (f) => addFiles(f))) {
      filesAddedRef.current = true
    }
  }, [initialFiles, addFiles])

  const handleFileDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault()
      const droppedFiles = Array.from(e.dataTransfer.files).filter(
        (f) => f.type === "application/pdf"
      )
      if (droppedFiles.length > 0) {
        addFiles(droppedFiles)
      }
    },
    [addFiles]
  )

  const handleFileSelect = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const selectedFiles = Array.from(e.target.files ?? [])
      if (selectedFiles.length > 0) {
        addFiles(selectedFiles)
      }
      e.target.value = ""
    },
    [addFiles]
  )

  const handleOpenSignatureCanvas = useCallback(() => {
    setShowSignatureCanvas(true)
  }, [])

  const handleOpenStampPicker = useCallback(() => {
    setShowStampPicker(true)
  }, [])

  const handleOpenInspector = useCallback(() => {
    setRightTab("inspector")
  }, [])

  const selectedFile = files.find((f) => f.id === selectedFileId) ?? null
  const currentPage = selectedFile?.currentPage ?? 1
  const pageCount = selectedFile?.pageCount ?? 0
  const pageFields = placedFields.filter((f) => f.pageIndex + 1 === currentPage)

  const handlePrevPage = useCallback(() => {
    if (currentPage > 1 && selectedFile) {
      actions.setCurrentPage(selectedFile.id, currentPage - 1)
    }
  }, [currentPage, selectedFile, actions])

  const handleNextPage = useCallback(() => {
    if (currentPage < pageCount && selectedFile) {
      actions.setCurrentPage(selectedFile.id, currentPage + 1)
    }
  }, [currentPage, pageCount, selectedFile, actions])

  const handleZoomIn = useCallback(() => {
    if (selectedFile) {
      actions.setZoom(selectedFile.id, Math.min(selectedFile.zoom + 0.25, 3))
    }
  }, [selectedFile, actions])

  const handleZoomOut = useCallback(() => {
    if (selectedFile) {
      actions.setZoom(selectedFile.id, Math.max(selectedFile.zoom - 0.25, 0.25))
    }
  }, [selectedFile, actions])

  const handlePageAreaClick = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (activeTool === "select" || !selectedFile) return
      const rect = e.currentTarget.getBoundingClientRect()
      const x = e.clientX - rect.left
      const y = e.clientY - rect.top
      const scale = selectedFile.zoom || 1

      if (activeTool === "signature" || activeTool === "initials") {
        setShowSignatureCanvas(true)
        return
      }

      if (activeTool === "stamp") {
        setShowStampPicker(true)
        return
      }

      const fieldType = activeTool as "initials" | "date" | "text" | "checkbox"
      const defaults = DEFAULT_FIELD_DEFAULTS[fieldType] || { width: 200, height: 30 }

      actions.placeField({
        type: fieldType,
        pageIndex: currentPage - 1,
        x: x / scale,
        y: y / scale,
        width: defaults.width,
        height: defaults.height,
        rotation: 0,
        value: fieldType === "date" ? formatDate() : "",
        appearance: { color: "#000", opacity: 1, scale: 1, rotation: 0, borderWidth: 0, borderColor: "#000", shadowEnabled: false, transparentBackground: true },
        locked: false,
        signerName: "User",
      })
    },
    [activeTool, currentPage, selectedFile, actions]
  )

  if (files.length === 0) {
    return (
      <div
        className="flex flex-col items-center justify-center min-h-[60vh] border-2 border-dashed rounded-lg m-4"
        onDragOver={(e) => e.preventDefault()}
        onDrop={handleFileDrop}
      >
        <FileSignature className="h-12 w-12 text-muted-foreground mb-4" />
        <h3 className="text-lg font-medium mb-2">Sign PDF Documents</h3>
        <p className="text-sm text-muted-foreground mb-4 text-center max-w-md">
          Drag and drop PDF files here, or click to browse.
          Add signatures, initials, dates, stamps, and text fields.
        </p>
        <div className="flex gap-2">
          <Button asChild>
            <label>
              <Upload className="h-4 w-4 mr-2" />
              Browse Files
              <input
                type="file"
                accept=".pdf"
                multiple
                className="hidden"
                onChange={handleFileSelect}
              />
            </label>
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div
      className="flex flex-col min-h-[70vh]"
      onDragOver={(e) => e.preventDefault()}
      onDrop={handleFileDrop}
    >
      <SignPdfToolbar
        onOpenSignatureCanvas={handleOpenSignatureCanvas}
        onOpenStampPicker={handleOpenStampPicker}
        onOpenInspector={handleOpenInspector}
      />

      <div className="flex flex-1 min-h-0">
        {showLeftSidebar && (
          <div className="w-48 border-r border-border flex-shrink-0 overflow-y-auto max-lg:hidden">
            <SignPdfThumbnailSidebar />
          </div>
        )}

        <div className="flex-1 min-w-0">
          <SignPdfPdfViewerInline
            selectedFile={selectedFile}
            currentPage={currentPage}
            zoom={selectedFile?.zoom ?? 1}
            pageFields={pageFields}
            selectedFieldId={selectedFieldId}
            onSelectField={actions.selectField}
            onMoveField={actions.moveField}
            onResizeField={actions.resizeField}
            onRotateField={actions.rotateField}
            onDeleteField={actions.deleteField}
            onPrevPage={handlePrevPage}
            onNextPage={handleNextPage}
            onZoomIn={handleZoomIn}
            onZoomOut={handleZoomOut}
            pageCount={pageCount}
            activeTool={activeTool}
            onPlaceField={actions.placeField}
            onPageAreaClick={handlePageAreaClick}
          />
        </div>

        {showRightSidebar && (
          <div className="w-64 border-l border-border flex-shrink-0 hidden lg:flex flex-col">
            <Tabs
              value={rightTab}
              onValueChange={(v) => setRightTab(v as typeof rightTab)}
              className="flex-1 flex flex-col"
            >
              <TabsList className="grid w-full grid-cols-3 mx-2 mt-2">
                <TabsTrigger value="inspector" className="text-xs">
                  Inspector
                </TabsTrigger>
                <TabsTrigger value="signatures" className="text-xs">
                  <FileSignature className="h-3 w-3" />
                </TabsTrigger>
                <TabsTrigger value="stamps" className="text-xs">
                  <Stamp className="h-3 w-3" />
                </TabsTrigger>
              </TabsList>
              <TabsContent value="inspector" className="flex-1 mt-0">
                <SignPdfInspector />
              </TabsContent>
              <TabsContent value="signatures" className="flex-1 mt-0">
                <SignPdfSignatureLibrary />
              </TabsContent>
              <TabsContent value="stamps" className="flex-1 mt-0">
                <SignPdfStampLibrary />
              </TabsContent>
            </Tabs>

            <SignPdfProgress />
          </div>
        )}
      </div>

      <div className="border-t border-border px-4 py-2 flex items-center justify-between">
        <div className="flex items-center gap-2">
          {isProcessing ? (
            <Button variant="destructive" size="sm" onClick={cancelSigning}>
              <X className="h-4 w-4 mr-1" />
              Cancel
            </Button>
          ) : (
            <Button size="sm" onClick={startSigning}>
              <FileSignature className="h-4 w-4 mr-1" />
              Sign All
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={downloadAll}>
            Download All
          </Button>
          <Button variant="outline" size="sm" onClick={() => setShowPreview(true)}>
            <Eye className="h-4 w-4 mr-1" />
            Preview
          </Button>
        </div>
        {currentMessage && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            {isProcessing && <Loader2 className="h-4 w-4 animate-spin" />}
            {currentMessage}
          </div>
        )}
      </div>

      <SignatureCanvasDialog
        open={showSignatureCanvas}
        onOpenChange={setShowSignatureCanvas}
      />
      <StampPickerDialog
        open={showStampPicker}
        onOpenChange={setShowStampPicker}
      />
      {showPreview && (
        <PreviewDialog
          selectedFile={selectedFile}
          pageFields={placedFields}
          onClose={() => setShowPreview(false)}
        />
      )}
    </div>
  )
}

interface PreviewDialogProps {
  selectedFile: SignPdfFileInfo | null
  pageFields: readonly PlacedField[]
  onClose: () => void
}

function PreviewDialog({ selectedFile, pageFields, onClose }: PreviewDialogProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    if (!selectedFile || !canvasRef.current) return
    const canvas = canvasRef.current
    let cancelled = false

    async function render() {
      try {
        const arrayBuffer = await selectedFile!.file.arrayBuffer()
        if (cancelled) return
        const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer })
        const doc = await loadingTask.promise
        if (cancelled) return

        for (let i = 1; i <= doc.numPages; i++) {
          if (cancelled) return
          const page = await doc.getPage(i)
          const viewport = page.getViewport({ scale: 1.5 })

          const pageCanvas = document.createElement("canvas")
          pageCanvas.width = viewport.width
          pageCanvas.height = viewport.height
          const ctx = pageCanvas.getContext("2d")
          if (!ctx) continue

          await page.render({ canvasContext: ctx, viewport, canvas: null } as never).promise
          const pageFieldsForPage = pageFields.filter((f) => f.pageIndex === i - 1)
          for (const field of pageFieldsForPage) {
            const fieldY = viewport.height - field.y - field.height
            if (field.imageDataUrl) {
              const img = await loadImage(field.imageDataUrl)
              if (cancelled) return
              ctx.globalAlpha = field.appearance.opacity
              ctx.drawImage(img, field.x, fieldY, field.width, field.height)
              ctx.globalAlpha = 1
            } else if (field.value) {
              ctx.fillStyle = "#000"
              ctx.font = `${Math.min(field.height * 0.7, 14)}px sans-serif`
              ctx.fillText(field.value, field.x + 4, fieldY + field.height / 2 + 5)
            }
          }

          const mainCtx = canvas.getContext("2d")
          if (!mainCtx) continue

          const totalHeight = i === 1 ? 0 : canvas.height
          canvas.width = Math.max(canvas.width, viewport.width)
          canvas.height = totalHeight + viewport.height + 10

          mainCtx.drawImage(pageCanvas, 0, totalHeight)
        }
      } catch (err) {
        console.error("Preview render failed:", err)
      }
    }

    render()
    return () => { cancelled = true }
  }, [selectedFile, pageFields])

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-white rounded-lg max-w-3xl w-full max-h-[90vh] flex flex-col" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b px-4 py-3">
          <h3 className="font-semibold">Preview — {selectedFile?.name}</h3>
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        </div>
        <div className="flex-1 overflow-auto p-4 flex justify-center bg-muted/30">
          <canvas ref={canvasRef} className="border shadow bg-white" />
        </div>
      </div>
    </div>
  )
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = reject
    img.src = src
  })
}

interface SignPdfPdfViewerInlineProps {
  selectedFile: SignPdfFileInfo | null
  currentPage: number
  zoom: number
  pageFields: readonly PlacedField[]
  selectedFieldId: string | null
  onSelectField: (id: string | null) => void
  onMoveField: (fieldId: string, x: number, y: number, pageIndex: number) => void
  onResizeField: (fieldId: string, width: number, height: number) => void
  onRotateField: (fieldId: string, rotation: number) => void
  onDeleteField: (fieldId: string) => void
  onPrevPage: () => void
  onNextPage: () => void
  onZoomIn: () => void
  onZoomOut: () => void
  pageCount: number
  activeTool: SignToolbarTool
  onPlaceField: (field: Omit<PlacedField, "id" | "createdAt">) => void
  onPageAreaClick: (e: React.MouseEvent<HTMLDivElement>) => void
}

function SignPdfPdfViewerInline({
  selectedFile,
  currentPage,
  zoom,
  pageFields,
  selectedFieldId,
  onSelectField,
  onMoveField,
  onResizeField,
  onRotateField,
  onDeleteField,
  onPrevPage,
  onNextPage,
  onZoomIn,
  onZoomOut,
  pageCount,
  onPageAreaClick,
}: SignPdfPdfViewerInlineProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const renderingRef = useRef(false)
  const containerRef = useRef<HTMLDivElement>(null)

  const [dragState, setDragState] = useState<{
    fieldId: string
    startX: number
    startY: number
    origX: number
    origY: number
  } | null>(null)

  const [resizeState, setResizeState] = useState<{
    fieldId: string
    handle: string
    startX: number
    startY: number
    origX: number
    origY: number
    origW: number
    origH: number
  } | null>(null)

  useEffect(() => {
    if (!dragState && !resizeState) return

    function handleMouseMove(e: MouseEvent) {
      if (dragState) {
        const dx = (e.clientX - dragState.startX) / zoom
        const dy = (e.clientY - dragState.startY) / zoom
        onMoveField(dragState.fieldId, dragState.origX + dx, dragState.origY + dy, currentPage - 1)
      }

      if (resizeState) {
        const dx = (e.clientX - resizeState.startX) / zoom
        const dy = (e.clientY - resizeState.startY) / zoom
        const { handle } = resizeState
        let newW = resizeState.origW
        let newH = resizeState.origH
        let newX = resizeState.origX
        let newY = resizeState.origY

        if (handle.includes("e")) newW = Math.max(20, resizeState.origW + dx)
        if (handle.includes("w")) {
          newW = Math.max(20, resizeState.origW - dx)
          newX = resizeState.origX + (resizeState.origW - newW)
        }
        if (handle.includes("s")) newH = Math.max(15, resizeState.origH + dy)
        if (handle.includes("n")) {
          newH = Math.max(15, resizeState.origH - dy)
          newY = resizeState.origY + (resizeState.origH - newH)
        }

        onMoveField(resizeState.fieldId, newX, newY, currentPage - 1)
        onResizeField(resizeState.fieldId, newW, newH)
      }
    }

    function handleMouseUp() {
      setDragState(null)
      setResizeState(null)
    }

    document.addEventListener("mousemove", handleMouseMove)
    document.addEventListener("mouseup", handleMouseUp)
    return () => {
      document.removeEventListener("mousemove", handleMouseMove)
      document.removeEventListener("mouseup", handleMouseUp)
    }
  }, [dragState, resizeState, zoom, currentPage, onMoveField, onResizeField])

  useEffect(() => {
    if (!selectedFile || !canvasRef.current) return
    if (renderingRef.current) return

    const canvas = canvasRef.current
    const file = selectedFile.file
    const page = currentPage
    const scale = zoom * 1.5
    let cancelled = false

    renderingRef.current = true

    async function renderPage() {
      try {
        const arrayBuffer = await file.arrayBuffer()
        if (cancelled) return

        const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer })
        const doc = await loadingTask.promise
        if (cancelled) return

        const pdfPage = await doc.getPage(page)
        if (cancelled) return

        const viewport = pdfPage.getViewport({ scale })
        canvas.height = viewport.height
        canvas.width = viewport.width

        const ctx = canvas.getContext("2d")
        if (!ctx || cancelled) return

        ctx.clearRect(0, 0, canvas.width, canvas.height)
        await pdfPage.render({ canvasContext: ctx, viewport, canvas: null } as never).promise
      } catch (err) {
        console.error("Sign PDF: Failed to render page:", err)
      } finally {
        renderingRef.current = false
      }
    }

    renderPage()

    return () => {
      cancelled = true
    }
  }, [selectedFile?.id, currentPage, zoom])

  if (!selectedFile) {
    return (
      <div className="flex h-full min-h-[50vh] items-center justify-center bg-muted/30">
        <p className="text-muted-foreground">No PDF loaded</p>
      </div>
    )
  }

  if (selectedFile.status === "loading") {
    return (
      <div className="flex h-full min-h-[50vh] items-center justify-center bg-muted/30">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (selectedFile.status === "error") {
    return (
      <div className="flex h-full min-h-[50vh] items-center justify-center bg-muted/30">
        <p className="text-destructive">{selectedFile.error || "Failed to load PDF"}</p>
      </div>
    )
  }

  return (
    <div className="flex flex-col h-full bg-muted/30">
      <div className="flex items-center justify-between border-b border-border px-4 py-2">
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={onPrevPage} disabled={currentPage <= 1}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span className="text-sm font-medium">Page {currentPage} of {pageCount}</span>
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={onNextPage} disabled={currentPage >= pageCount}>
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={onZoomOut} disabled={zoom <= 0.25}>
            <ZoomOut className="h-4 w-4" />
          </Button>
          <span className="text-sm text-muted-foreground w-12 text-center">{Math.round(zoom * 100)}%</span>
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={onZoomIn} disabled={zoom >= 3}>
            <ZoomIn className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <div
        ref={containerRef}
        className="flex-1 overflow-auto p-4 flex items-start justify-center"
        onClick={(e) => {
          if (e.target === e.currentTarget || (e.target as HTMLElement).tagName === "DIV") {
            onPageAreaClick(e)
          }
        }}
      >
        <div
          className="relative bg-white shadow-lg"
          style={{ transform: `scale(${zoom})`, transformOrigin: "top center" }}
        >
          <canvas ref={canvasRef} className="block" />

          {pageFields.map((field) => (
            <FieldOverlay
              key={field.id}
              field={field}
              isSelected={selectedFieldId === field.id}
              onSelect={() => onSelectField(field.id)}
              onDragStart={(clientX, clientY) => {
                onSelectField(field.id)
                setDragState({
                  fieldId: field.id,
                  startX: clientX,
                  startY: clientY,
                  origX: field.x,
                  origY: field.y,
                })
              }}
              onResizeStart={(handle, clientX, clientY) => {
                setResizeState({
                  fieldId: field.id,
                  handle,
                  startX: clientX,
                  startY: clientY,
                  origX: field.x,
                  origY: field.y,
                  origW: field.width,
                  origH: field.height,
                })
              }}
              onRotate={(rotation) => onRotateField(field.id, rotation)}
              onDelete={() => onDeleteField(field.id)}
            />
          ))}
        </div>
      </div>
    </div>
  )
}

interface FieldOverlayProps {
  field: PlacedField
  isSelected: boolean
  onSelect: () => void
  onDragStart: (clientX: number, clientY: number) => void
  onResizeStart: (handle: string, clientX: number, clientY: number) => void
  onRotate: (rotation: number) => void
  onDelete: () => void
}

const FIELD_COLORS: Record<string, string> = {
  signature: "border-blue-500 bg-blue-500/10",
  initials: "border-green-500 bg-green-500/10",
  date: "border-orange-500 bg-orange-500/10",
  text: "border-purple-500 bg-purple-500/10",
  checkbox: "border-yellow-500 bg-yellow-500/10",
  stamp: "border-red-500 bg-red-500/10",
}

const RESIZE_HANDLES = ["nw", "ne", "sw", "se", "n", "s", "e", "w"] as const

function FieldOverlay({ field, isSelected, onSelect, onDragStart, onResizeStart, onRotate, onDelete }: FieldOverlayProps) {
  return (
    <div
      className={cn(
        "absolute rounded",
        FIELD_COLORS[field.type] || "border-blue-500 bg-blue-500/10",
        "border-2",
        field.locked && "pointer-events-none opacity-60",
        isSelected && "ring-2 ring-primary ring-offset-1"
      )}
      style={{
        left: field.x,
        top: field.y,
        width: field.width,
        height: field.height,
        transform: `rotate(${field.rotation}deg)`,
        cursor: field.locked ? "default" : "move",
      }}
      onClick={(e) => {
        e.stopPropagation()
        onSelect()
      }}
      onMouseDown={(e) => {
        if (field.locked) return
        e.stopPropagation()
        onDragStart(e.clientX, e.clientY)
      }}
    >
      {field.imageDataUrl ? (
        <img src={field.imageDataUrl} alt={field.type} className="w-full h-full object-contain pointer-events-none" />
      ) : (
        <div className="w-full h-full flex items-center justify-center text-xs text-muted-foreground pointer-events-none">
          {field.value || field.type}
        </div>
      )}

      {isSelected && !field.locked && (
        <>
          {RESIZE_HANDLES.map((handle) => (
            <div
              key={handle}
              className={cn(
                "absolute w-3 h-3 bg-primary border-2 border-white rounded-sm",
                handle.includes("n") && "top-0 -translate-y-1/2",
                handle.includes("s") && "bottom-0 translate-y-1/2",
                handle.includes("w") && "left-0 -translate-x-1/2",
                handle.includes("e") && "right-0 translate-x-1/2",
                handle === "nw" && "cursor-nw-resize",
                handle === "ne" && "cursor-ne-resize",
                handle === "sw" && "cursor-sw-resize",
                handle === "se" && "cursor-se-resize",
                handle === "n" && "cursor-n-resize left-1/2 -translate-x-1/2",
                handle === "s" && "cursor-s-resize left-1/2 -translate-x-1/2",
                handle === "e" && "cursor-e-resize top-1/2 -translate-y-1/2",
                handle === "w" && "cursor-w-resize top-1/2 -translate-y-1/2",
              )}
              onMouseDown={(e) => {
                e.stopPropagation()
                onResizeStart(handle, e.clientX, e.clientY)
              }}
            />
          ))}

          <button
            className="absolute -top-3 -right-3 w-6 h-6 bg-destructive text-white rounded-full flex items-center justify-center text-xs hover:bg-destructive/80 z-10"
            onClick={(e) => { e.stopPropagation(); onDelete() }}
          >
            <X className="h-3 w-3" />
          </button>

          <button
            className="absolute -top-3 -left-3 w-6 h-6 bg-primary text-white rounded-full flex items-center justify-center text-xs hover:bg-primary/80 z-10"
            onClick={(e) => { e.stopPropagation(); onRotate((field.rotation + 15) % 360) }}
          >
            ↻
          </button>
        </>
      )}
    </div>
  )
}
