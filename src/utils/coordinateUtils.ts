// ============================================================
// PDF Forms - Coordinate Conversion Utilities
// ============================================================

import type { FieldPosition, PageDimensions } from "@/types/pdfForms"

// --- PDF Coordinate System ---
// PDF origin is bottom-left. Y increases upward.
// Fabric/rendering origin is top-left. Y increases downward.

/**
 * Convert PDF coordinates (bottom-left origin) to screen coordinates (top-left origin).
 */
export function pdfToScreen(
  pdfX: number,
  pdfY: number,
  pageHeight: number,
  scale: number
): { x: number; y: number } {
  return {
    x: pdfX * scale,
    y: (pageHeight - pdfY) * scale,
  }
}

/**
 * Convert screen coordinates (top-left origin) to PDF coordinates (bottom-left origin).
 */
export function screenToPdf(
  screenX: number,
  screenY: number,
  pageHeight: number,
  scale: number
): { x: number; y: number } {
  return {
    x: screenX / scale,
    y: (pageHeight - screenY / scale),
  }
}

/**
 * Convert field position from PDF coords to screen coords.
 */
export function pdfFieldToScreen(
  field: { position: FieldPosition },
  pageHeight: number,
  scale: number
): FieldPosition {
  const screenPos = pdfToScreen(
    field.position.x,
    field.position.y + field.position.height,
    pageHeight,
    scale
  )
  return {
    x: screenPos.x,
    y: screenPos.y,
    width: field.position.width * scale,
    height: field.position.height * scale,
    rotation: field.position.rotation,
  }
}

/**
 * Convert field position from screen coords to PDF coords.
 */
export function screenFieldToPdf(
  field: { position: FieldPosition },
  pageHeight: number,
  scale: number
): FieldPosition {
  const pdfPos = screenToPdf(
    field.position.x,
    field.position.y + field.position.height,
    pageHeight,
    scale
  )
  return {
    x: pdfPos.x,
    y: pdfPos.y,
    width: field.position.width / scale,
    height: field.position.height / scale,
    rotation: field.position.rotation,
  }
}

/**
 * Get center point of a field in screen coordinates.
 */
export function getFieldCenter(
  position: FieldPosition
): { x: number; y: number } {
  return {
    x: position.x + position.width / 2,
    y: position.y + position.height / 2,
  }
}

/**
 * Move field by delta in screen coordinates.
 */
export function moveField(
  position: FieldPosition,
  dx: number,
  dy: number
): FieldPosition {
  return {
    ...position,
    x: position.x + dx,
    y: position.y + dy,
  }
}

/**
 * Resize field from a specific handle.
 */
export function resizeField(
  position: FieldPosition,
  handle: "nw" | "n" | "ne" | "e" | "se" | "s" | "sw" | "w",
  dx: number,
  dy: number,
  minWidth = 20,
  minHeight = 16
): FieldPosition {
  let { x, y, width, height } = position

  switch (handle) {
    case "nw":
      x += dx
      y += dy
      width -= dx
      height -= dy
      break
    case "n":
      y += dy
      height -= dy
      break
    case "ne":
      y += dy
      width += dx
      height -= dy
      break
    case "e":
      width += dx
      break
    case "se":
      width += dx
      height += dy
      break
    case "s":
      height += dy
      break
    case "sw":
      x += dx
      width -= dx
      height += dy
      break
    case "w":
      x += dx
      width -= dx
      break
  }

  // Enforce minimum dimensions
  if (width < minWidth) {
    width = minWidth
  }
  if (height < minHeight) {
    height = minHeight
  }

  return { x, y, width, height, rotation: position.rotation }
}

/**
 * Calculate equal spacing between fields.
 */
export function distributeFields(
  fields: readonly { position: FieldPosition }[],
  direction: "horizontal" | "vertical"
): readonly FieldPosition[] {
  if (fields.length < 3) return fields.map((f) => f.position)

  const sorted = [...fields].sort((a, b) =>
    direction === "horizontal"
      ? a.position.x - b.position.x
      : a.position.y - b.position.y
  )

  const first = sorted[0].position
  const last = sorted[sorted.length - 1].position

  const totalSpace =
    direction === "horizontal"
      ? last.x + last.width - first.x
      : last.y + last.height - first.y

  const totalFieldSize = sorted.reduce(
    (sum, f) =>
      sum + (direction === "horizontal" ? f.position.width : f.position.height),
    0
  )

  const gap = (totalSpace - totalFieldSize) / (sorted.length - 1)

  let currentPos =
    direction === "horizontal" ? first.x + first.width : first.y + first.height

  return sorted.map((field, i) => {
    if (i === 0) return field.position
    const newPos = { ...field.position }
    if (direction === "horizontal") {
      newPos.x = currentPos + gap
      currentPos = newPos.x + newPos.width
    } else {
      newPos.y = currentPos + gap
      currentPos = newPos.y + newPos.height
    }
    return newPos
  })
}

/**
 * Align fields to a common edge.
 */
export function alignFields(
  fields: readonly { position: FieldPosition }[],
  direction: "left" | "center" | "right" | "top" | "middle" | "bottom"
): readonly FieldPosition[] {
  if (fields.length === 0) return []

  const positions = fields.map((f) => f.position)

  switch (direction) {
    case "left": {
      const minX = Math.min(...positions.map((p) => p.x))
      return positions.map((p) => ({ ...p, x: minX }))
    }
    case "center": {
      const centers = positions.map((p) => p.x + p.width / 2)
      const avgCenter = centers.reduce((a, b) => a + b, 0) / centers.length
      return positions.map((p) => ({
        ...p,
        x: avgCenter - p.width / 2,
      }))
    }
    case "right": {
      const maxRight = Math.max(...positions.map((p) => p.x + p.width))
      return positions.map((p) => ({
        ...p,
        x: maxRight - p.width,
      }))
    }
    case "top": {
      const minY = Math.min(...positions.map((p) => p.y))
      return positions.map((p) => ({ ...p, y: minY }))
    }
    case "middle": {
      const mids = positions.map((p) => p.y + p.height / 2)
      const avgMid = mids.reduce((a, b) => a + b, 0) / mids.length
      return positions.map((p) => ({
        ...p,
        y: avgMid - p.height / 2,
      }))
    }
    case "bottom": {
      const maxBottom = Math.max(...positions.map((p) => p.y + p.height))
      return positions.map((p) => ({
        ...p,
        y: maxBottom - p.height,
      }))
    }
  }
}

/**
 * Constrain field within page bounds.
 */
export function constrainToPage(
  position: FieldPosition,
  pageDimensions: PageDimensions
): FieldPosition {
  let { x, y, width, height } = position

  // Ensure field stays within page
  x = Math.max(0, Math.min(x, pageDimensions.width - width))
  y = Math.max(0, Math.min(y, pageDimensions.height - height))

  // If field is larger than page, scale it down
  if (width > pageDimensions.width) {
    width = pageDimensions.width
    x = 0
  }
  if (height > pageDimensions.height) {
    height = pageDimensions.height
    y = 0
  }

  return { x, y, width, height, rotation: position.rotation }
}

/**
 * Calculate distance between two points.
 */
export function distance(
  x1: number,
  y1: number,
  x2: number,
  y2: number
): number {
  return Math.sqrt((x2 - x1) ** 2 + (y2 - y1) ** 2)
}

/**
 * Check if a point is near a field edge (for resize handle detection).
 */
export function isNearFieldEdge(
  px: number,
  py: number,
  position: FieldPosition,
  threshold = 6
): "nw" | "n" | "ne" | "e" | "se" | "s" | "sw" | "w" | null {
  const { x, y, width, height } = position
  const corners = {
    nw: { x, y },
    ne: { x: x + width, y },
    se: { x: x + width, y: y + height },
    sw: { x, y: y + height },
  }

  // Check corners first
  for (const [handle, corner] of Object.entries(corners)) {
    if (distance(px, py, corner.x, corner.y) < threshold) {
      return handle as "nw" | "ne" | "se" | "sw"
    }
  }

  // Check edges
  const edges: Array<{
    handle: "n" | "e" | "s" | "w"
    check: (px: number, py: number) => boolean
  }> = [
    { handle: "n", check: (px, py) => py >= y - threshold && py <= y + threshold && px >= x && px <= x + width },
    { handle: "s", check: (px, py) => py >= y + height - threshold && py <= y + height + threshold && px >= x && px <= x + width },
    { handle: "w", check: (px, py) => px >= x - threshold && px <= x + threshold && py >= y && py <= y + height },
    { handle: "e", check: (px, py) => px >= x + width - threshold && px <= x + width + threshold && py >= y && py <= y + height },
  ]

  for (const edge of edges) {
    if (edge.check(px, py)) return edge.handle
  }

  return null
}
