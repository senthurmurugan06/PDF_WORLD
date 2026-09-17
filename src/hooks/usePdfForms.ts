// ============================================================
// PDF Forms - Custom Hooks
// ============================================================

import { useCallback, useEffect, useRef, useState } from "react"
import { pdfjsLib } from "@/lib/pdfjs"
import { usePDFFormsStore } from "@/store/pdfFormsStore"
import { validateFields, type ValidationResult } from "@/lib/validation"

// --- usePdfForms Hook ---
export function usePdfForms() {
  const store = usePDFFormsStore()
  const { actions } = store

  const loadPDF = useCallback(
    async (file: File) => {
      actions.setLoading(true)
      actions.setError(null)

      try {
        const arrayBuffer = await file.arrayBuffer()
        const pdfDoc = await pdfjsLib.getDocument({ data: arrayBuffer }).promise

        actions.setFile(file)
        actions.setPdfDoc(pdfDoc)
        actions.setNumPages(pdfDoc.numPages)
        actions.setCurrentPage(1)

        // Get page dimensions
        for (let i = 1; i <= pdfDoc.numPages; i++) {
          const page = await pdfDoc.getPage(i)
          const viewport = page.getViewport({ scale: 1 })
          actions.setPageDimensions(i, {
            width: viewport.width,
            height: viewport.height,
            rotation: page.rotate,
          })
        }

        // Detect existing form fields
        const { parsePDFFormFields } = await import("@/lib/formEngine")
        const existingFields = await parsePDFFormFields(pdfDoc)
        if (existingFields.length > 0) {
          actions.loadFields(existingFields)
        }

        return pdfDoc
      } catch (err) {
        const message = err instanceof Error ? err.message : "Failed to load PDF"
        actions.setError(message)
        return null
      } finally {
        actions.setLoading(false)
      }
    },
    [actions]
  )

  const savePDF = useCallback(async () => {
    actions.setSaving(true)
    try {
      // Save logic will be implemented
      await new Promise((resolve) => setTimeout(resolve, 500))
    } finally {
      actions.setSaving(false)
    }
  }, [actions])

  const exportPDF = useCallback(
    async (mode: "interactive" | "flattened" | "readonly" = "interactive") => {
      if (!store.file) return

      actions.setExporting(true)
      try {
        const { exportFormPDF, downloadBlob } = await import("@/lib/formExport")
        const blob = await exportFormPDF(
          store.file,
          store.fields,
          {
            ...store.exportOptions,
            mode,
          },
          (progress, message) => {
            console.log(`${progress}%: ${message}`)
          }
        )
        downloadBlob(blob, store.fileName.replace(".pdf", `_form_${mode}.pdf`))
      } finally {
        actions.setExporting(false)
      }
    },
    [store.file, store.fields, store.exportOptions, actions]
  )

  return {
    ...store,
    loadPDF,
    savePDF,
    exportPDF,
  }
}

// --- useFieldSelection Hook ---
export function useFieldSelection() {
  const { selectedFieldId, fields, actions } = usePDFFormsStore()

  const selectedField = selectedFieldId
    ? fields.find((f) => f.id === selectedFieldId) || null
    : null

  const selectField = useCallback(
    (fieldId: string | null) => {
      actions.selectField(fieldId)
    },
    [actions]
  )

  const selectNextField = useCallback(() => {
    if (!selectedFieldId) {
      if (fields.length > 0) {
        actions.selectField(fields[0].id)
      }
      return
    }
    const idx = fields.findIndex((f) => f.id === selectedFieldId)
    if (idx < fields.length - 1) {
      actions.selectField(fields[idx + 1].id)
    }
  }, [selectedFieldId, fields, actions])

  const selectPrevField = useCallback(() => {
    if (!selectedFieldId) {
      if (fields.length > 0) {
        actions.selectField(fields[fields.length - 1].id)
      }
      return
    }
    const idx = fields.findIndex((f) => f.id === selectedFieldId)
    if (idx > 0) {
      actions.selectField(fields[idx - 1].id)
    }
  }, [selectedFieldId, fields, actions])

  return {
    selectedField,
    selectedFieldId,
    selectField,
    selectNextField,
    selectPrevField,
    deselectAll: actions.deselectAll,
  }
}

// --- useValidation Hook ---
export function useValidation() {
  const { fields, actions } = usePDFFormsStore()

  const validate = useCallback((): ValidationResult => {
    const result = validateFields(fields)
    actions.setValidationErrors(result.errors)
    return result
  }, [fields, actions])

  const validateOnSubmit = useCallback((): boolean => {
    actions.setShowValidationErrors(true)
    const result = validate()
    return result.isValid
  }, [validate, actions])

  const clearValidation = useCallback(() => {
    actions.setValidationErrors([])
    actions.setShowValidationErrors(false)
  }, [actions])

  return {
    validate,
    validateOnSubmit,
    clearValidation,
  }
}

// --- useKeyboardShortcuts Hook ---
export function useKeyboardShortcuts() {
  const { actions, selectedFieldId, fields } = usePDFFormsStore()

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignore if typing in input
      const target = e.target as HTMLElement
      if (
        target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.tagName === "SELECT" ||
        target.isContentEditable
      ) {
        return
      }

      const ctrl = e.ctrlKey || e.metaKey
      const shift = e.shiftKey

      // Ctrl+S - Save
      if (ctrl && e.key === "s") {
        e.preventDefault()
        actions.setSaving(true)
        // Trigger save
        return
      }

      // Ctrl+Z - Undo
      if (ctrl && !shift && e.key === "z") {
        e.preventDefault()
        actions.undo()
        return
      }

      // Ctrl+Y or Ctrl+Shift+Z - Redo
      if ((ctrl && e.key === "y") || (ctrl && shift && e.key === "z")) {
        e.preventDefault()
        actions.redo()
        return
      }

      // Ctrl+C - Copy
      if (ctrl && e.key === "c" && selectedFieldId) {
        e.preventDefault()
        actions.copyFields([selectedFieldId])
        return
      }

      // Ctrl+V - Paste
      if (ctrl && e.key === "v") {
        e.preventDefault()
        actions.pasteFields()
        return
      }

      // Ctrl+D - Duplicate
      if (ctrl && e.key === "d" && selectedFieldId) {
        e.preventDefault()
        actions.duplicateField(selectedFieldId)
        return
      }

      // Ctrl+A - Select All
      if (ctrl && e.key === "a") {
        e.preventDefault()
        actions.selectAllFields()
        return
      }

      // Delete/Backspace - Delete
      if (e.key === "Delete" || e.key === "Backspace") {
        if (selectedFieldId) {
          e.preventDefault()
          actions.removeField(selectedFieldId)
        }
        return
      }

      // Escape - Deselect
      if (e.key === "Escape") {
        e.preventDefault()
        actions.deselectAll()
        actions.setPendingFieldType(null)
        return
      }

      // Arrow keys - Move field
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key)) {
        if (selectedFieldId) {
          e.preventDefault()
          const delta = shift ? 10 : 1
          switch (e.key) {
            case "ArrowUp":
              actions.moveField(selectedFieldId, 0, -delta)
              break
            case "ArrowDown":
              actions.moveField(selectedFieldId, 0, delta)
              break
            case "ArrowLeft":
              actions.moveField(selectedFieldId, -delta, 0)
              break
            case "ArrowRight":
              actions.moveField(selectedFieldId, delta, 0)
              break
          }
        }
        return
      }

      // Tab - Next/Prev field
      if (e.key === "Tab") {
        e.preventDefault()
        const sortedFields = [...fields].sort(
          (a, b) => a.tabIndex - b.tabIndex
        )
        if (sortedFields.length === 0) return

        const currentIdx = selectedFieldId
          ? sortedFields.findIndex((f) => f.id === selectedFieldId)
          : -1

        let nextIdx: number
        if (shift) {
          nextIdx = currentIdx <= 0 ? sortedFields.length - 1 : currentIdx - 1
        } else {
          nextIdx = currentIdx >= sortedFields.length - 1 ? 0 : currentIdx + 1
        }
        actions.selectField(sortedFields[nextIdx].id)
        return
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [actions, selectedFieldId, fields])
}

// --- useFieldDrag Hook ---
export function useFieldDrag(
  fieldId: string,
  onDragEnd?: (x: number, y: number) => void
) {
  const [isDragging, setIsDragging] = useState(false)
  const startPosRef = useRef({ x: 0, y: 0 })
  const startFieldPosRef = useRef({ x: 0, y: 0 })
  const { fields, actions } = usePDFFormsStore()

  const field = fields.find((f) => f.id === fieldId)

  const handleMouseDown = useCallback(
    (e: React.MouseEvent) => {
      if (!field) return
      e.stopPropagation()
      e.preventDefault()
      setIsDragging(true)
      startPosRef.current = { x: e.clientX, y: e.clientY }
      startFieldPosRef.current = {
        x: field.position.x,
        y: field.position.y,
      }
      actions.selectField(fieldId)
    },
    [field, fieldId, actions]
  )

  const handleMouseMove = useCallback(
    (e: MouseEvent) => {
      if (!isDragging) return
      const dx = e.clientX - startPosRef.current.x
      const dy = e.clientY - startPosRef.current.y
      actions.updateFieldPosition(fieldId, {
        x: startFieldPosRef.current.x + dx,
        y: startFieldPosRef.current.y + dy,
      })
    },
    [isDragging, fieldId, actions]
  )

  const handleMouseUp = useCallback(() => {
    if (!isDragging) return
    setIsDragging(false)
    if (field && onDragEnd) {
      onDragEnd(field.position.x, field.position.y)
    }
  }, [isDragging, field, onDragEnd])

  useEffect(() => {
    if (isDragging) {
      window.addEventListener("mousemove", handleMouseMove)
      window.addEventListener("mouseup", handleMouseUp)
      return () => {
        window.removeEventListener("mousemove", handleMouseMove)
        window.removeEventListener("mouseup", handleMouseUp)
      }
    }
  }, [isDragging, handleMouseMove, handleMouseUp])

  return {
    isDragging,
    handleMouseDown,
  }
}

// --- useAutoScroll Hook ---
export function useAutoScroll(containerRef: React.RefObject<HTMLDivElement | null>) {
  const scrollToField = useCallback(
    (fieldId: string) => {
      const container = containerRef.current
      if (!container) return

      const fieldEl = container.querySelector(`[data-field-id="${fieldId}"]`)
      if (!fieldEl) return

      const containerRect = container.getBoundingClientRect()
      const fieldRect = fieldEl.getBoundingClientRect()

      if (
        fieldRect.top < containerRect.top ||
        fieldRect.bottom > containerRect.bottom
      ) {
        fieldEl.scrollIntoView({
          behavior: "smooth",
          block: "center",
        })
      }
    },
    [containerRef]
  )

  return { scrollToField }
}
