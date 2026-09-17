// ============================================================
// Sign PDF - Signature Manager (Pluggable Abstraction)
// ============================================================
//
// Interface: SignatureManager
// Implementation: ClientSignatureManager
//
// Manages signature creation, storage, and retrieval.
// Handles draw, type, and upload signature modes.
//
// Future replacement: Cloud-based, HSM, Certificate-based, etc.
// ============================================================

import type { SavedSignature, SignatureStroke } from "@/types/signPdf"

export interface SignatureManager {
  createFromStrokes(
    strokes: readonly SignatureStroke[],
    options: { width: number; height: number; color: string; backgroundColor?: string }
  ): string

  createFromText(
    text: string,
    options: {
      fontFamily: string
      fontSize: number
      color: string
      backgroundColor?: string
      width: number
      height: number
    }
  ): string

  createFromImageDataUrl(imageDataUrl: string, maxWidth?: number): string

  resizeImageDataUrl(imageDataUrl: string, maxWidth: number, maxHeight: number): string

  validateImage(file: File): { valid: boolean; error?: string }

  saveSignature(signature: Omit<SavedSignature, "id" | "createdAt">): SavedSignature

  loadSignatures(): readonly SavedSignature[]

  persistSignatures(signatures: readonly SavedSignature[]): void

  deleteSignature(id: string): void

  dispose(): void
}

function generateId(): string {
  return `sig_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`
}

export class ClientSignatureManager implements SignatureManager {
  private canvas: HTMLCanvasElement | null = null
  private ctx: CanvasRenderingContext2D | null = null

  private getCanvas(): HTMLCanvasElement {
    if (!this.canvas) {
      this.canvas = document.createElement("canvas")
      this.canvas.width = 1
      this.canvas.height = 1
    }
    return this.canvas
  }

  private getCtx(): CanvasRenderingContext2D {
    const canvas = this.getCanvas()
    if (!this.ctx || this.ctx.canvas !== canvas) {
      this.ctx = canvas.getContext("2d")!
    }
    return this.ctx
  }

  createFromStrokes(
    strokes: readonly SignatureStroke[],
    options: { width: number; height: number; color: string; backgroundColor?: string }
  ): string {
    const canvas = this.getCanvas()
    const ctx = this.getCtx()

    canvas.width = options.width
    canvas.height = options.height

    if (options.backgroundColor) {
      ctx.fillStyle = options.backgroundColor
      ctx.fillRect(0, 0, canvas.width, canvas.height)
    } else {
      ctx.clearRect(0, 0, canvas.width, canvas.height)
    }

    for (const stroke of strokes) {
      if (stroke.points.length < 2) continue

      ctx.beginPath()
      ctx.strokeStyle = stroke.color || options.color
      ctx.lineWidth = stroke.width || 2
      ctx.lineCap = "round"
      ctx.lineJoin = "round"

      const points = stroke.points
      ctx.moveTo(points[0].x, points[0].y)

      for (let i = 1; i < points.length - 1; i++) {
        const midX = (points[i].x + points[i + 1].x) / 2
        const midY = (points[i].y + points[i + 1].y) / 2
        ctx.quadraticCurveTo(points[i].x, points[i].y, midX, midY)
      }

      if (points.length >= 2) {
        const last = points[points.length - 1]
        ctx.lineTo(last.x, last.y)
      }

      ctx.stroke()
    }

    return canvas.toDataURL("image/png")
  }

  createFromText(
    text: string,
    options: {
      fontFamily: string
      fontSize: number
      color: string
      backgroundColor?: string
      width: number
      height: number
    }
  ): string {
    const canvas = this.getCanvas()
    const ctx = this.getCtx()

    canvas.width = options.width
    canvas.height = options.height

    if (options.backgroundColor) {
      ctx.fillStyle = options.backgroundColor
      ctx.fillRect(0, 0, canvas.width, canvas.height)
    } else {
      ctx.clearRect(0, 0, canvas.width, canvas.height)
    }

    ctx.font = `${options.fontSize}px ${options.fontFamily}`
    ctx.fillStyle = options.color
    ctx.textAlign = "center"
    ctx.textBaseline = "middle"

    ctx.fillText(text, canvas.width / 2, canvas.height / 2, canvas.width - 8)

    return canvas.toDataURL("image/png")
  }

  createFromImageDataUrl(imageDataUrl: string, maxWidth = 400): string {
    return new Promise<string>((resolve) => {
      const img = new Image()
      img.onload = () => {
        const canvas = this.getCanvas()
        const ctx = this.getCtx()

        let { width, height } = img
        if (width > maxWidth) {
          height = (height * maxWidth) / width
          width = maxWidth
        }

        canvas.width = width
        canvas.height = height
        ctx.clearRect(0, 0, width, height)
        ctx.drawImage(img, 0, 0, width, height)

        resolve(canvas.toDataURL("image/png"))
      }
      img.onerror = () => resolve(imageDataUrl)
      img.src = imageDataUrl
    }) as unknown as string
  }

  resizeImageDataUrl(imageDataUrl: string, maxWidth: number, maxHeight: number): string {
    const canvas = this.getCanvas()
    const ctx = this.getCtx()

    return new Promise<string>((resolve) => {
      const img = new Image()
      img.onload = () => {
        let { width, height } = img
        const ratio = Math.min(maxWidth / width, maxHeight / height)
        if (ratio < 1) {
          width *= ratio
          height *= ratio
        }

        canvas.width = width
        canvas.height = height
        ctx.clearRect(0, 0, width, height)
        ctx.drawImage(img, 0, 0, width, height)

        resolve(canvas.toDataURL("image/png"))
      }
      img.onerror = () => resolve(imageDataUrl)
      img.src = imageDataUrl
    }) as unknown as string
  }

  validateImage(file: File): { valid: boolean; error?: string } {
    const validTypes = ["image/png", "image/jpeg", "image/jpg", "image/svg+xml"]
    if (!validTypes.includes(file.type)) {
      return { valid: false, error: "Invalid file type. Use PNG, JPG, or SVG." }
    }
    const maxSize = 10 * 1024 * 1024
    if (file.size > maxSize) {
      return { valid: false, error: "File too large. Maximum size is 10MB." }
    }
    return { valid: true }
  }

  saveSignature(signature: Omit<SavedSignature, "id" | "createdAt">): SavedSignature {
    const saved: SavedSignature = {
      ...signature,
      id: generateId(),
      createdAt: Date.now(),
    }
    const existing = this.loadSignatures()
    this.persistSignatures([...existing, saved])
    return saved
  }

  loadSignatures(): readonly SavedSignature[] {
    try {
      const data = localStorage.getItem("pdfworld_saved_signatures")
      return data ? (JSON.parse(data) as SavedSignature[]) : []
    } catch {
      return []
    }
  }

  persistSignatures(signatures: readonly SavedSignature[]): void {
    try {
      localStorage.setItem("pdfworld_saved_signatures", JSON.stringify(signatures))
    } catch {
      // localStorage full or unavailable
    }
  }

  deleteSignature(id: string): void {
    const existing = this.loadSignatures()
    this.persistSignatures(existing.filter((s) => s.id !== id))
  }

  dispose(): void {
    this.canvas = null
    this.ctx = null
  }
}

export function createSignatureManager(): SignatureManager {
  return new ClientSignatureManager()
}
