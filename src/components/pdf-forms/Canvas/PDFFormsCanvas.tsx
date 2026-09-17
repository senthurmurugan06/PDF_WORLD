// ============================================================
// PDF Forms - Main Canvas (PDF Viewer + Field Overlays)
// ============================================================

import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react"
import { usePDFFormsStore } from "@/store/pdfFormsStore"
import { FormFieldOverlay } from "./FormFieldOverlay"
import { createFormField } from "@/utils/fieldHelpers"
import type { FormField, FormFieldType } from "@/types/pdfForms"

interface PDFFormsCanvasProps {
  containerRef?: React.RefObject<HTMLDivElement | null>
}

export function PDFFormsCanvas(_props: PDFFormsCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const scrollContainerRef = useRef<HTMLDivElement>(null)
  const renderTaskRef = useRef<any>(null)
  const {
    pdfDoc,
    currentPage,
    zoom,
    fields,
    selectedFieldId,
    editorMode,
    pendingFieldType,
    grid,
    actions,
  } = usePDFFormsStore()

  const [pageDimensions, setPageDimensions] = useState<{
    width: number
    height: number
  } | null>(null)
  const [isRendering, setIsRendering] = useState(false)

  // Render PDF page
  useEffect(() => {
    if (!pdfDoc || !canvasRef.current) return

    const renderPage = async () => {
      // Cancel any ongoing render
      if (renderTaskRef.current) {
        renderTaskRef.current.cancel()
        renderTaskRef.current = null
      }

      setIsRendering(true)

      try {
        const page = await pdfDoc.getPage(currentPage)
        const baseViewport = page.getViewport({ scale: 1 })
        const scaledViewport = page.getViewport({ scale: zoom * 1.5 }) // 1.5x for retina

        setPageDimensions({
          width: baseViewport.width,
          height: baseViewport.height,
        })

        const canvas = canvasRef.current
        if (!canvas) return

        canvas.width = scaledViewport.width
        canvas.height = scaledViewport.height

        const ctx = canvas.getContext("2d")
        if (!ctx) return

        // Clear canvas
        ctx.clearRect(0, 0, canvas.width, canvas.height)

        // Render PDF
        const renderTask = page.render({
          canvas,
          canvasContext: ctx,
          viewport: scaledViewport,
        })
        renderTaskRef.current = renderTask

        await renderTask.promise
        renderTaskRef.current = null
      } catch (err: unknown) {
        if (err && typeof err === "object" && "name" in err) {
          // RenderCancelledException - ignore
        }
      } finally {
        setIsRendering(false)
      }
    }

    renderPage()

    return () => {
      if (renderTaskRef.current) {
        renderTaskRef.current.cancel()
        renderTaskRef.current = null
      }
    }
  }, [pdfDoc, currentPage, zoom])

  // Get fields for current page
  const pageFields = fields.filter((f) => f.page === currentPage)

  // Handle canvas click (create mode)
  const handleCanvasClick = useCallback(
    (e: React.MouseEvent) => {
      if (editorMode !== "create" || !pendingFieldType) return

      const rect = canvasRef.current?.getBoundingClientRect()
      if (!rect) return

      const x = (e.clientX - rect.left) / zoom
      const y = (e.clientY - rect.top) / zoom

      const newField = createFormField(
        pendingFieldType as FormFieldType,
        currentPage,
        { x, y },
        undefined
      )

      actions.addField(newField)
      actions.selectField(newField.id)
    },
    [editorMode, pendingFieldType, currentPage, zoom, actions]
  )

  // Handle field click
  const handleFieldClick = useCallback(
    (field: FormField, e: React.MouseEvent) => {
      e.stopPropagation()
      actions.selectField(field.id)
    },
    [actions]
  )

  // Handle field value change (fill mode)
  const handleFieldValueChange = useCallback(
    (fieldId: string, value: string) => {
      actions.setFieldValue(fieldId, value)
    },
    [actions]
  )

  // Handle field drag end (edit mode)
  const handleFieldDragEnd = useCallback(
    (fieldId: string, x: number, y: number) => {
      actions.updateFieldPosition(fieldId, { x, y })
    },
    [actions]
  )

  // Handle background click (deselect)
  const handleBackgroundClick = useCallback(() => {
    actions.deselectAll()
  }, [actions])

  return (
    <div
      ref={scrollContainerRef}
      className="flex-1 overflow-auto p-6 flex items-start justify-center"
      onClick={handleBackgroundClick}
    >
      <div
        className="relative shadow-lg rounded-lg overflow-hidden bg-white"
        style={{
          width: pageDimensions ? pageDimensions.width * zoom : 612,
          height: pageDimensions ? pageDimensions.height * zoom : 792,
        }}
      >
        {/* PDF Canvas */}
        <canvas
          ref={canvasRef}
          className="absolute inset-0"
          style={{
            width: "100%",
            height: "100%",
          }}
          onClick={handleCanvasClick}
        />

        {/* Grid Overlay */}
        {grid.visible && (
          <div
            className="absolute inset-0 pointer-events-none opacity-20"
            style={{
              backgroundImage: `
                linear-gradient(rgba(0,0,0,0.1) 1px, transparent 1px),
                linear-gradient(90deg, rgba(0,0,0,0.1) 1px, transparent 1px)
              `,
              backgroundSize: `${grid.size * zoom}px ${grid.size * zoom}px`,
            }}
          />
        )}

        {/* Form Field Overlays */}
        {pageFields.map((field) => (
          <FormFieldOverlay
            key={field.id}
            field={field}
            zoom={zoom}
            isSelected={selectedFieldId === field.id}
            editorMode={editorMode}
            onClick={handleFieldClick}
            onValueChange={handleFieldValueChange}
            onDragEnd={handleFieldDragEnd}
          />
        ))}

        {/* Pending Field Indicator */}
        {editorMode === "create" && pendingFieldType && (
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-gray-900 text-white text-[10px] font-medium px-3 py-1.5 rounded-full shadow-lg">
            Click to place {pendingFieldType} field
          </div>
        )}

        {/* Loading Indicator */}
        {isRendering && (
          <div className="absolute inset-0 flex items-center justify-center bg-white/50">
            <div className="w-6 h-6 border-2 border-red-500 border-t-transparent rounded-full animate-spin" />
          </div>
        )}
      </div>
    </div>
  )
}
