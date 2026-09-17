// ============================================================
// Sign PDF - Field Manager (Pluggable Abstraction)
// ============================================================
//
// Interface: FieldManager
// Implementation: ClientFieldManager
//
// Manages PDF form field placement, manipulation, and rendering.
// Handles drag-drop, resize, rotate, snap-to-grid, alignment.
//
// Future replacement: PDF.js Forms, AcroForms, XFA, etc.
// ============================================================

import type {
  PlacedField,
  SignatureTool,
  SignatureAppearance,
  FieldDefaults,
} from "@/types/signPdf"
import { DEFAULT_FIELD_DEFAULTS } from "@/types/signPdf"

export interface FieldManager {
  createField(
    type: SignatureTool,
    options: {
      pageIndex: number
      x: number
      y: number
      value?: string
      imageDataUrl?: string
      appearance?: Partial<SignatureAppearance>
      signerName?: string
      defaults?: FieldDefaults
    }
  ): PlacedField

  moveField(field: PlacedField, x: number, y: number, pageIndex: number): PlacedField

  resizeField(field: PlacedField, width: number, height: number): PlacedField

  rotateField(field: PlacedField, rotation: number): PlacedField

  snapToGrid(field: PlacedField, gridSize: number): PlacedField

  alignFields(
    fields: readonly PlacedField[],
    alignment: "left" | "center" | "right" | "top" | "middle" | "bottom"
  ): readonly PlacedField[]

  renderFieldToCanvas(
    field: PlacedField,
    ctx: CanvasRenderingContext2D,
    scale: number
  ): void

  getFieldBounds(field: PlacedField): {
    x: number
    y: number
    width: number
    height: number
  }

  isPointInField(
    x: number,
    y: number,
    field: PlacedField,
    scale?: number
  ): boolean

  generateStampSvg(
    type: string,
    label: string,
    color: string,
    borderColor: string
  ): string

  dispose(): void
}

export class ClientFieldManager implements FieldManager {
  private defaults: FieldDefaults = DEFAULT_FIELD_DEFAULTS

  createField(
    type: SignatureTool,
    options: {
      pageIndex: number
      x: number
      y: number
      value?: string
      imageDataUrl?: string
      appearance?: Partial<SignatureAppearance>
      signerName?: string
      defaults?: FieldDefaults
    }
  ): PlacedField {
    const d = options.defaults ?? this.defaults
    const dims = d[type] ?? d.text

    return {
      id: `field_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
      type,
      pageIndex: options.pageIndex,
      x: options.x,
      y: options.y,
      width: dims.width,
      height: dims.height,
      rotation: 0,
      value: options.value ?? "",
      imageDataUrl: options.imageDataUrl,
      appearance: {
        color: "#000000",
        opacity: 1,
        scale: 1,
        rotation: 0,
        borderWidth: 0,
        borderColor: "#000000",
        shadowEnabled: false,
        transparentBackground: true,
        ...options.appearance,
      },
      locked: false,
      signerName: options.signerName,
      createdAt: Date.now(),
    }
  }

  moveField(field: PlacedField, x: number, y: number, pageIndex: number): PlacedField {
    return { ...field, x, y, pageIndex }
  }

  resizeField(field: PlacedField, width: number, height: number): PlacedField {
    return {
      ...field,
      width: Math.max(20, width),
      height: Math.max(15, height),
    }
  }

  rotateField(field: PlacedField, rotation: number): PlacedField {
    return { ...field, rotation: rotation % 360 }
  }

  snapToGrid(field: PlacedField, gridSize: number): PlacedField {
    return {
      ...field,
      x: Math.round(field.x / gridSize) * gridSize,
      y: Math.round(field.y / gridSize) * gridSize,
    }
  }

  alignFields(
    fields: readonly PlacedField[],
    alignment: "left" | "center" | "right" | "top" | "middle" | "bottom"
  ): readonly PlacedField[] {
    if (fields.length < 2) return fields

    switch (alignment) {
      case "left": {
        const minX = Math.min(...fields.map((f) => f.x))
        return fields.map((f) => ({ ...f, x: minX }))
      }
      case "center": {
        const avgX = fields.reduce((s, f) => s + f.x + f.width / 2, 0) / fields.length
        return fields.map((f) => ({ ...f, x: avgX - f.width / 2 }))
      }
      case "right": {
        const maxX = Math.max(...fields.map((f) => f.x + f.width))
        return fields.map((f) => ({ ...f, x: maxX - f.width }))
      }
      case "top": {
        const minY = Math.min(...fields.map((f) => f.y))
        return fields.map((f) => ({ ...f, y: minY }))
      }
      case "middle": {
        const avgY = fields.reduce((s, f) => s + f.y + f.height / 2, 0) / fields.length
        return fields.map((f) => ({ ...f, y: avgY - f.height / 2 }))
      }
      case "bottom": {
        const maxY = Math.max(...fields.map((f) => f.y + f.height))
        return fields.map((f) => ({ ...f, y: maxY - f.height }))
      }
      default:
        return fields
    }
  }

  renderFieldToCanvas(
    field: PlacedField,
    ctx: CanvasRenderingContext2D,
    scale: number
  ): void {
    ctx.save()

    const x = field.x * scale
    const y = field.y * scale
    const w = field.width * scale
    const h = field.height * scale

    ctx.globalAlpha = field.appearance.opacity

    if (field.appearance.rotation) {
      const cx = x + w / 2
      const cy = y + h / 2
      ctx.translate(cx, cy)
      ctx.rotate((field.appearance.rotation * Math.PI) / 180)
      ctx.translate(-cx, -cy)
    }

    if (field.appearance.borderWidth > 0) {
      ctx.strokeStyle = field.appearance.borderColor
      ctx.lineWidth = field.appearance.borderWidth
      ctx.strokeRect(x, y, w, h)
    }

    if (field.imageDataUrl) {
      const img = new Image()
      img.src = field.imageDataUrl
      if (img.complete) {
        ctx.drawImage(img, x, y, w, h)
      }
    } else if (field.value) {
      ctx.fillStyle = field.appearance.color
      const fontSize = Math.min(h * 0.7, 14 * scale)
      ctx.font = `${fontSize}px sans-serif`
      ctx.textAlign = "center"
      ctx.textBaseline = "middle"
      ctx.fillText(field.value, x + w / 2, y + h / 2, w - 4 * scale)
    }

    ctx.restore()
  }

  getFieldBounds(field: PlacedField): {
    x: number
    y: number
    width: number
    height: number
  } {
    return { x: field.x, y: field.y, width: field.width, height: field.height }
  }

  isPointInField(x: number, y: number, field: PlacedField, scale = 1): boolean {
    const fx = field.x * scale
    const fy = field.y * scale
    const fw = field.width * scale
    const fh = field.height * scale
    return x >= fx && x <= fx + fw && y >= fy && y <= fy + fh
  }

  generateStampSvg(
    _type: string,
    label: string,
    color: string,
    borderColor: string
  ): string {
    const w = 150
    const h = 60
    return `data:image/svg+xml,${encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
        <rect x="2" y="2" width="${w - 4}" height="${h - 4}" rx="4" fill="none" stroke="${borderColor}" stroke-width="3"/>
        <text x="${w / 2}" y="${h / 2}" text-anchor="middle" dominant-baseline="central"
          font-family="Arial, sans-serif" font-size="16" font-weight="bold" fill="${color}">${label}</text>
      </svg>`
    )}`
  }

  dispose(): void {
    // Cleanup
  }
}

export function createFieldManager(): FieldManager {
  return new ClientFieldManager()
}
