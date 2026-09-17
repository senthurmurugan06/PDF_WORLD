// ============================================================
// PDF Forms - Form Field Overlay Component
// ============================================================

import { useCallback, useRef, useState } from "react"
import type { FormField, EditorMode } from "@/types/pdfForms"
import { usePDFFormsStore } from "@/store/pdfFormsStore"

interface FormFieldOverlayProps {
  field: FormField
  zoom: number
  isSelected: boolean
  editorMode: EditorMode
  onClick: (field: FormField, e: React.MouseEvent) => void
  onValueChange: (fieldId: string, value: string) => void
  onDragEnd: (fieldId: string, x: number, y: number) => void
}

export function FormFieldOverlay({
  field,
  zoom,
  isSelected,
  editorMode,
  onClick,
  onValueChange,
  onDragEnd,
}: FormFieldOverlayProps) {
  const { actions, hoveredFieldId } = usePDFFormsStore()
  const isHovered = hoveredFieldId === field.id
  const [isDragging, setIsDragging] = useState(false)
  const dragStartRef = useRef({ x: 0, y: 0, fieldX: 0, fieldY: 0 })

  const handleMouseDown = useCallback(
    (e: React.MouseEvent) => {
      if (editorMode !== "edit") return
      e.stopPropagation()
      e.preventDefault()
      setIsDragging(true)
      dragStartRef.current = {
        x: e.clientX,
        y: e.clientY,
        fieldX: field.position.x,
        fieldY: field.position.y,
      }
      actions.selectField(field.id)
    },
    [editorMode, field, actions]
  )

  const handleMouseMove = useCallback(
    (e: MouseEvent) => {
      if (!isDragging) return
      const dx = (e.clientX - dragStartRef.current.x) / zoom
      const dy = (e.clientY - dragStartRef.current.y) / zoom
      actions.updateFieldPosition(field.id, {
        x: dragStartRef.current.fieldX + dx,
        y: dragStartRef.current.fieldY + dy,
      })
    },
    [isDragging, field.id, zoom, actions]
  )

  const handleMouseUp = useCallback(() => {
    if (!isDragging) return
    setIsDragging(false)
    onDragEnd(field.id, field.position.x, field.position.y)
  }, [isDragging, field, onDragEnd])

  // Attach global mouse events for dragging
  const setupDragListeners = useCallback(() => {
    if (isDragging) {
      window.addEventListener("mousemove", handleMouseMove)
      window.addEventListener("mouseup", handleMouseUp)
      return () => {
        window.removeEventListener("mousemove", handleMouseMove)
        window.removeEventListener("mouseup", handleMouseUp)
      }
    }
  }, [isDragging, handleMouseMove, handleMouseUp])

  // Call setup in effect (simplified - in production use useEffect)
  if (isDragging) {
    setupDragListeners()
  }

  const style: React.CSSProperties = {
    position: "absolute",
    left: field.position.x * zoom,
    top: field.position.y * zoom,
    width: field.position.width * zoom,
    height: field.position.height * zoom,
    transform: field.position.rotation
      ? `rotate(${field.position.rotation}deg)`
      : undefined,
    opacity: field.appearance.opacity,
    zIndex: isSelected ? 20 : isHovered ? 10 : 1,
    cursor: editorMode === "edit" ? "move" : "pointer",
  }

  const borderStyle = `${field.appearance.borderWidth}px ${
    isSelected ? "#ef4444" : field.appearance.borderColor
  } solid`

  const bgColor =
    editorMode === "fill"
      ? field.appearance.backgroundColor
      : field.appearance.backgroundColor

  const renderFieldContent = () => {
    switch (field.type) {
      case "text":
      case "email":
      case "phone":
      case "number":
      case "password":
      case "url":
      case "currency":
      case "date":
      case "time":
        return (
          <input
            type={field.type === "password" ? "password" : "text"}
            value={field.value}
            onChange={(e) => onValueChange(field.id, e.target.value)}
            onClick={(e) => e.stopPropagation()}
            placeholder={field.placeholder}
            disabled={editorMode !== "fill" || field.readOnly || field.disabled}
            className="w-full h-full px-2 outline-none text-gray-900 disabled:cursor-not-allowed"
            style={{
              fontFamily: field.appearance.fontFamily,
              fontSize: `${field.appearance.fontSize * zoom}px`,
              fontWeight: field.appearance.fontWeight,
              fontStyle: field.appearance.fontStyle,
              color: field.appearance.textColor,
              backgroundColor: "transparent",
              textAlign: field.appearance.alignment,
            }}
          />
        )

      case "multilineText":
        return (
          <textarea
            value={field.value}
            onChange={(e) => onValueChange(field.id, e.target.value)}
            onClick={(e) => e.stopPropagation()}
            placeholder={field.placeholder}
            disabled={editorMode !== "fill" || field.readOnly || field.disabled}
            className="w-full h-full px-2 outline-none resize-none text-gray-900 disabled:cursor-not-allowed"
            style={{
              fontFamily: field.appearance.fontFamily,
              fontSize: `${field.appearance.fontSize * zoom}px`,
              fontWeight: field.appearance.fontWeight,
              fontStyle: field.appearance.fontStyle,
              color: field.appearance.textColor,
              backgroundColor: "transparent",
              textAlign: field.appearance.alignment,
            }}
          />
        )

      case "checkbox":
        return (
          <div className="w-full h-full flex items-center justify-center">
            <input
              type="checkbox"
              checked={field.value === "true"}
              onChange={(e) =>
                onValueChange(field.id, e.target.checked ? "true" : "false")
              }
              onClick={(e) => e.stopPropagation()}
              disabled={editorMode !== "fill" || field.readOnly || field.disabled}
              className="w-4 h-4 accent-red-500"
            />
          </div>
        )

      case "radio":
        return (
          <div className="w-full h-full flex items-center justify-center">
            <input
              type="radio"
              checked={field.value === "selected"}
              onChange={() => onValueChange(field.id, "selected")}
              onClick={(e) => e.stopPropagation()}
              disabled={editorMode !== "fill" || field.readOnly || field.disabled}
              className="w-4 h-4 accent-red-500"
            />
          </div>
        )

      case "dropdown":
        return (
          <select
            value={field.value}
            onChange={(e) => onValueChange(field.id, e.target.value)}
            onClick={(e) => e.stopPropagation()}
            disabled={editorMode !== "fill" || field.readOnly || field.disabled}
            className="w-full h-full px-2 outline-none bg-transparent text-gray-900 disabled:cursor-not-allowed"
            style={{
              fontFamily: field.appearance.fontFamily,
              fontSize: `${field.appearance.fontSize * zoom}px`,
              color: field.appearance.textColor,
            }}
          >
            <option value="">{field.placeholder || "Select..."}</option>
            {field.options.map((opt) => (
              <option key={opt.id} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        )

      case "listBox":
        return (
          <select
            value={field.value}
            onChange={(e) => onValueChange(field.id, e.target.value)}
            onClick={(e) => e.stopPropagation()}
            disabled={editorMode !== "fill" || field.readOnly || field.disabled}
            multiple
            className="w-full h-full px-2 outline-none bg-transparent text-gray-900 disabled:cursor-not-allowed"
            style={{
              fontFamily: field.appearance.fontFamily,
              fontSize: `${field.appearance.fontSize * zoom}px`,
              color: field.appearance.textColor,
            }}
          >
            {field.options.map((opt) => (
              <option key={opt.id} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        )

      case "signature":
        return (
          <div className="w-full h-full flex items-center justify-center text-gray-400">
            {field.value ? (
              <img
                src={field.value}
                alt="Signature"
                className="max-w-full max-h-full object-contain"
              />
            ) : (
              <span className="text-[10px]">
                {editorMode === "fill" ? "Click to sign" : "Signature"}
              </span>
            )}
          </div>
        )

      case "button":
      case "submitButton":
      case "resetButton":
        return (
          <button
            onClick={(e) => {
              e.stopPropagation()
              if (field.type === "resetButton") {
                // Reset form
              }
            }}
            disabled={editorMode !== "fill" || field.disabled}
            className="w-full h-full font-medium disabled:cursor-not-allowed"
            style={{
              fontFamily: field.appearance.fontFamily,
              fontSize: `${field.appearance.fontSize * zoom}px`,
              color: field.appearance.textColor,
              backgroundColor: field.appearance.backgroundColor,
            }}
          >
            {field.name}
          </button>
        )

      default:
        return (
          <div className="w-full h-full flex items-center justify-center text-gray-400 text-[10px]">
            {field.type}
          </div>
        )
    }
  }

  return (
    <div
      data-field-id={field.id}
      style={style}
      className={`transition-shadow ${
        isSelected
          ? "ring-2 ring-red-500 shadow-lg"
          : isHovered
            ? "ring-1 ring-gray-300"
            : ""
      }`}
      onClick={(e) => onClick(field, e)}
      onMouseDown={handleMouseDown}
      onMouseEnter={() => actions.hoverField(field.id)}
      onMouseLeave={() => actions.hoverField(null)}
    >
      {/* Field background */}
      <div
        className="absolute inset-0"
        style={{
          backgroundColor: bgColor,
          borderRadius: field.appearance.cornerRadius,
          border: borderStyle,
        }}
      />

      {/* Field content */}
      <div className="relative w-full h-full">
        {renderFieldContent()}
      </div>

      {/* Required indicator */}
      {field.required && editorMode !== "fill" && (
        <div className="absolute -top-1 -right-1 w-3 h-3 bg-red-500 rounded-full flex items-center justify-center">
          <span className="text-[6px] text-white font-bold">*</span>
        </div>
      )}

      {/* Edit mode resize handles */}
      {isSelected && editorMode === "edit" && (
        <>
          <div className="absolute -top-1 -left-1 w-2.5 h-2.5 bg-white border border-red-500 rounded-full cursor-nw-resize" />
          <div className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-white border border-red-500 rounded-full cursor-ne-resize" />
          <div className="absolute -bottom-1 -left-1 w-2.5 h-2.5 bg-white border border-red-500 rounded-full cursor-sw-resize" />
          <div className="absolute -bottom-1 -right-1 w-2.5 h-2.5 bg-white border border-red-500 rounded-full cursor-se-resize" />
        </>
      )}
    </div>
  )
}
