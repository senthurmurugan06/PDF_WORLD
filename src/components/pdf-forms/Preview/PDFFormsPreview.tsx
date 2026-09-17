// ============================================================
// PDF Forms - Preview Component
// ============================================================

import { useEffect, useRef, useState } from "react"
import { usePDFFormsStore } from "@/store/pdfFormsStore"
import { FormFieldOverlay } from "../Canvas/FormFieldOverlay"
import type { FormField } from "@/types/pdfForms"

export function PDFFormsPreview() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const renderTaskRef = useRef<any>(null)
  const {
    pdfDoc,
    currentPage,
    zoom,
    fields,
    selectedFieldId,
    actions,
  } = usePDFFormsStore()

  const [pageDimensions, setPageDimensions] = useState<{
    width: number
    height: number
  } | null>(null)

  // Render PDF page (read-only)
  useEffect(() => {
    if (!pdfDoc || !canvasRef.current) return

    const renderPage = async () => {
      if (renderTaskRef.current) {
        renderTaskRef.current.cancel()
        renderTaskRef.current = null
      }

      try {
        const page = await pdfDoc.getPage(currentPage)
        const baseViewport = page.getViewport({ scale: 1 })
        const scaledViewport = page.getViewport({ scale: zoom * 1.5 })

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

        ctx.clearRect(0, 0, canvas.width, canvas.height)

        const renderTask = page.render({
          canvas,
          canvasContext: ctx,
          viewport: scaledViewport,
        })
        renderTaskRef.current = renderTask
        await renderTask.promise
      } catch {
        // Ignore render cancellation
      }
    }

    renderPage()

    return () => {
      if (renderTaskRef.current) {
        renderTaskRef.current.cancel()
      }
    }
  }, [pdfDoc, currentPage, zoom])

  const pageFields = fields.filter((f) => f.page === currentPage && !f.hidden)

  const handleFieldClick = (_field: FormField, e: React.MouseEvent) => {
    e.stopPropagation()
  }

  const handleFieldValueChange = (fieldId: string, value: string) => {
    actions.setFieldValue(fieldId, value)
  }

  const handleFieldDragEnd = () => {
    // No-op in preview mode
  }

  return (
    <div className="flex-1 overflow-auto p-6 flex items-start justify-center bg-gray-50">
      <div
        className="relative shadow-lg rounded-lg overflow-hidden bg-white"
        style={{
          width: pageDimensions ? pageDimensions.width * zoom : 612,
          height: pageDimensions ? pageDimensions.height * zoom : 792,
        }}
      >
        <canvas
          ref={canvasRef}
          className="absolute inset-0"
          style={{ width: "100%", height: "100%" }}
        />

        {/* Read-only field overlays */}
        {pageFields.map((field) => (
          <FormFieldOverlay
            key={field.id}
            field={field}
            zoom={zoom}
            isSelected={selectedFieldId === field.id}
            editorMode="fill"
            onClick={handleFieldClick}
            onValueChange={handleFieldValueChange}
            onDragEnd={handleFieldDragEnd}
          />
        ))}

        {/* Preview badge */}
        <div className="absolute top-4 right-4 bg-blue-500 text-white text-[10px] font-bold px-2.5 py-1 rounded-full shadow">
          PREVIEW MODE
        </div>
      </div>
    </div>
  )
}
