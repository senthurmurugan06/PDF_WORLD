import * as fabric from "fabric"
import type { AlignDirection, LayerOrder, GuideLine, GridSettings } from "./types"

export function alignObjects(
  canvas: fabric.Canvas,
  direction: AlignDirection
) {
  const active = canvas.getActiveObject()
  if (!active || active.type === "activeSelection") return

  const canvasWidth = (canvas.getWidth() as number) / (canvas.viewportTransform?.[0] || 1)
  const canvasHeight = (canvas.getHeight() as number) / (canvas.viewportTransform?.[3] || 1)
  const obj = active
  const bound = obj.getBoundingRect()

  switch (direction) {
    case "left":
      obj.set("left", obj.left - bound.left)
      break
    case "center":
      obj.set("left", obj.left + (canvasWidth / 2 - (bound.left + bound.width / 2)))
      break
    case "right":
      obj.set("left", obj.left + (canvasWidth - (bound.left + bound.width)))
      break
    case "top":
      obj.set("top", obj.top - bound.top)
      break
    case "middle":
      obj.set("top", obj.top + (canvasHeight / 2 - (bound.top + bound.height / 2)))
      break
    case "bottom":
      obj.set("top", obj.top + (canvasHeight - (bound.top + bound.height)))
      break
  }
  obj.setCoords()
  canvas.requestRenderAll()
}

export function distributeObjects(
  canvas: fabric.Canvas,
  direction: "horizontal" | "vertical"
) {
  const active = canvas.getActiveObject()
  if (!active || active.type !== "activeSelection") return

  const objects = (active as fabric.ActiveSelection).getObjects()
  if (objects.length < 3) return

  const sorted = [...objects].sort((a, b) =>
    direction === "horizontal" ? a.left - b.left : a.top - b.top
  )

  const first = sorted[0].getBoundingRect()
  const last = sorted[sorted.length - 1].getBoundingRect()
  const totalSpace =
    direction === "horizontal"
      ? last.left + last.width - first.left
      : last.top + last.height - first.top

  let usedSpace = 0
  for (const obj of sorted) {
    const rect = obj.getBoundingRect()
    usedSpace += direction === "horizontal" ? rect.width : rect.height
  }

  const gap = (totalSpace - usedSpace) / (sorted.length - 1)
  let offset =
    direction === "horizontal" ? first.left : first.top

  for (const obj of sorted) {
    const rect = obj.getBoundingRect()
    if (direction === "horizontal") {
      obj.set("left", offset + (obj.left - rect.left))
      offset += rect.width + gap
    } else {
      obj.set("top", offset + (obj.top - rect.top))
      offset += rect.height + gap
    }
    obj.setCoords()
  }
  canvas.requestRenderAll()
}

export function setLayerOrder(
  canvas: fabric.Canvas,
  order: LayerOrder
) {
  const active = canvas.getActiveObject()
  if (!active) return

  switch (order) {
    case "front":
      canvas.bringObjectToFront(active)
      break
    case "forward":
      canvas.bringObjectForward(active)
      break
    case "backward":
      canvas.sendObjectBackwards(active)
      break
    case "back": {
      const objects = canvas.getObjects()
      const bgIndex = objects.findIndex((o: any) => o.id === "pdf-background")
      if (bgIndex >= 0) {
        ;(canvas as any).moveTo(active, bgIndex + 1)
      } else {
        canvas.sendObjectToBack(active)
      }
      break
    }
  }
  canvas.requestRenderAll()
}

export function snapToGridValue(
  value: number,
  gridSize: number
): number {
  return Math.round(value / gridSize) * gridSize
}

export function drawGridOverlay(
  canvas: fabric.Canvas,
  settings: GridSettings
) {
  const existing = canvas.getObjects().filter((o: any) => o.id === "grid-overlay")
  existing.forEach((o) => canvas.remove(o))

  if (!settings.visible) {
    canvas.requestRenderAll()
    return
  }

  const zoom = canvas.viewportTransform?.[0] || 1
  const width = (canvas.getWidth() as number) / zoom
  const height = (canvas.getHeight() as number) / zoom
  const size = settings.size

  for (let x = 0; x <= width; x += size) {
    const line = new fabric.Line([x, 0, x, height], {
      stroke: "rgba(0,0,0,0.08)",
      strokeWidth: 1 / zoom,
      selectable: false,
      evented: false,
      excludeFromExport: true,
    } as any)
    ;(line as any).id = "grid-overlay"
    canvas.add(line)
    canvas.sendObjectToBack(line)
  }

  for (let y = 0; y <= height; y += size) {
    const line = new fabric.Line([0, y, width, y], {
      stroke: "rgba(0,0,0,0.08)",
      strokeWidth: 1 / zoom,
      selectable: false,
      evented: false,
      excludeFromExport: true,
    } as any)
    ;(line as any).id = "grid-overlay"
    canvas.add(line)
    canvas.sendObjectToBack(line)
  }

  canvas.requestRenderAll()
}

export function drawRulerGuides(
  canvas: fabric.Canvas,
  guides: GuideLine[]
) {
  const existing = canvas.getObjects().filter((o: any) => o.id?.startsWith("guide-"))
  existing.forEach((o) => canvas.remove(o))

  const zoom = canvas.viewportTransform?.[0] || 1

  for (const guide of guides) {
    let line: fabric.FabricObject
    if (guide.orientation === "horizontal") {
      const width = (canvas.getWidth() as number) / zoom
      line = new fabric.Line([0, guide.position, width, guide.position], {
        stroke: "#3b82f6",
        strokeWidth: 1 / zoom,
        strokeDashArray: [4 / zoom, 4 / zoom],
        selectable: false,
        evented: false,
        excludeFromExport: true,
      } as any)
    } else {
      const height = (canvas.getHeight() as number) / zoom
      line = new fabric.Line([guide.position, 0, guide.position, height], {
        stroke: "#3b82f6",
        strokeWidth: 1 / zoom,
        strokeDashArray: [4 / zoom, 4 / zoom],
        selectable: false,
        evented: false,
        excludeFromExport: true,
      } as any)
    }
    ;(line as any).id = `guide-${guide.id}`
    canvas.add(line)
  }
  canvas.requestRenderAll()
}

export function createStampText(
  text: string,
  color: string,
  bgColor: string,
  left: number,
  top: number
): fabric.Group {
  const rect = new fabric.Rect({
    width: text.length * 14 + 30,
    height: 40,
    fill: bgColor,
    stroke: color,
    strokeWidth: 2,
    rx: 4,
    ry: 4,
  })

  const label = new fabric.IText(text, {
    fontSize: 16,
    fontWeight: "bold",
    fontFamily: "Helvetica",
    fill: color,
    textAlign: "center",
    originX: "center",
    originY: "center",
    left: (text.length * 14 + 30) / 2,
    top: 20,
  })

  const group = new fabric.Group([rect, label], {
    left,
    top,
    originX: "center",
    originY: "center",
  })

  return group
}

export function createStickyNote(
  text: string,
  left: number,
  top: number
): fabric.Group {
  const size = 120
  const rect = new fabric.Rect({
    width: size,
    height: size,
    fill: "#fef08a",
    stroke: "#eab308",
    strokeWidth: 1,
    shadow: new fabric.Shadow({
      color: "rgba(0,0,0,0.15)",
      blur: 8,
      offsetX: 2,
      offsetY: 2,
    }),
  })

  const noteText = new fabric.IText(text || "Note...", {
    fontSize: 11,
    fontFamily: "Helvetica",
    fill: "#713f12",
    width: size - 16,
    left: 8,
    top: 8,
  })

  const group = new fabric.Group([rect, noteText], {
    left,
    top,
  })

  return group
}

export function createCallout(
  text: string,
  left: number,
  top: number
): fabric.Group {
  const bodyRect = new fabric.Rect({
    width: 160,
    height: 50,
    fill: "#ffffff",
    stroke: "#374151",
    strokeWidth: 1.5,
    rx: 6,
    ry: 6,
    shadow: new fabric.Shadow({
      color: "rgba(0,0,0,0.1)",
      blur: 6,
      offsetX: 1,
      offsetY: 1,
    }),
  })

  const pointer = new fabric.Triangle({
    width: 12,
    height: 10,
    fill: "#ffffff",
    stroke: "#374151",
    strokeWidth: 1.5,
    angle: 180,
    left: 20,
    top: -9,
  })

  const calloutText = new fabric.IText(text || "Comment", {
    fontSize: 12,
    fontFamily: "Helvetica",
    fill: "#1f2937",
    left: 10,
    top: 14,
  })

  const group = new fabric.Group([bodyRect, pointer, calloutText], {
    left,
    top,
  })

  return group
}

export function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).substring(2, 8)}`
}
