// ============================================================
// Sign PDF - PDF Signature Engine (Main Orchestrator)
// ============================================================
//
// Interface: PdfSignatureEngine
// Implementation: ClientPdfSignatureEngine
//
// Orchestrates all signing operations through sub-engines.
// The UI communicates ONLY with this engine.
//
// Future replacement: Swap createPdfSignatureEngine() to
// return a LibreOffice, Aspose, or Cloud-based implementation.
// ============================================================

import { pdfjsLib } from "@/lib/pdfjs"
import {
  createSignatureManager,
  type SignatureManager,
} from "./signatureManager"
import {
  createFieldManager,
  type FieldManager,
} from "./fieldManager"
import {
  createAuditTrailEngine,
  type AuditTrailEngine,
} from "./auditTrailEngine"
import {
  createSignExportEngine,
  type SignExportEngine,
} from "./signExportEngine"
import {
  createApprovalWorkflowEngine,
  type ApprovalWorkflowEngine,
} from "./approvalWorkflowEngine"
import type {
  PlacedField,
  SignatureTool,
  SignatureAppearance,
  SignatureStroke,
  SignExportSettings,
  AuditTrail,
  SavedSignature,
} from "@/types/signPdf"

export interface PdfSignatureEngine {
  loadPdf(
    file: File,
    password?: string
  ): Promise<{ pageCount: number; pageTitle: string }>

  createSignatureFromStrokes(
    strokes: readonly SignatureStroke[],
    options: { width: number; height: number; color: string }
  ): string

  createSignatureFromText(
    text: string,
    options: {
      fontFamily: string
      fontSize: number
      color: string
      width: number
      height: number
    }
  ): string

  createSignatureFromImage(imageDataUrl: string): Promise<string>

  placeField(
    type: SignatureTool,
    options: {
      pageIndex: number
      x: number
      y: number
      value?: string
      imageDataUrl?: string
      appearance?: Partial<SignatureAppearance>
      signerName?: string
    }
  ): PlacedField

  moveField(fieldId: string, x: number, y: number, pageIndex: number): PlacedField | null
  resizeField(fieldId: string, width: number, height: number): PlacedField | null
  rotateField(fieldId: string, rotation: number): PlacedField | null
  deleteField(fieldId: string): boolean
  duplicateField(field: PlacedField): PlacedField | null
  alignField(fieldId: string, alignment: "left" | "center" | "right" | "top" | "middle" | "bottom"): PlacedField | null
  lockField(fieldId: string, locked: boolean): PlacedField | null
  moveFieldToPage(fieldId: string, pageIndex: number, pageCount: number): PlacedField | null

  saveSignature(signature: Omit<SavedSignature, "id" | "createdAt">): SavedSignature
  loadSignatures(): readonly SavedSignature[]
  deleteSavedSignature(id: string): void

  createAuditTrail(documentBytes: Uint8Array): Promise<AuditTrail>
  addAuditEntry(trail: AuditTrail, action: string, signerName: string, signatureId?: string): Promise<AuditTrail>

  exportPdf(
    file: File,
    fields: readonly PlacedField[],
    settings: SignExportSettings,
    signerName: string
  ): Promise<Blob>

  renderPageToCanvas(
    file: File,
    pageNumber: number,
    canvas: HTMLCanvasElement,
    scale?: number
  ): Promise<void>

  dispose(): void
}

export class ClientPdfSignatureEngine implements PdfSignatureEngine {
  private signatureManager: SignatureManager
  private fieldManager: FieldManager
  private auditTrailEngine: AuditTrailEngine
  private exportEngine: SignExportEngine
  private approvalWorkflowEngine: ApprovalWorkflowEngine
  private loadedDocs: Map<string, unknown> = new Map()

  constructor() {
    this.signatureManager = createSignatureManager()
    this.fieldManager = createFieldManager()
    this.auditTrailEngine = createAuditTrailEngine()
    this.exportEngine = createSignExportEngine()
    this.approvalWorkflowEngine = createApprovalWorkflowEngine()
  }

  async loadPdf(
    file: File,
    password?: string
  ): Promise<{ pageCount: number; pageTitle: string }> {
    const arrayBuffer = await file.arrayBuffer()

    const loadingTask = pdfjsLib.getDocument(
      password ? { data: arrayBuffer, password } : { data: arrayBuffer }
    )
    const doc = await loadingTask.promise
    const metadata = await doc.getMetadata()
    const title = (metadata.info as Record<string, unknown>)?.Title as
      | string
      | undefined

    const pageCount = doc.numPages
    const pageTitle = title || file.name.replace(/\.pdf$/i, "")

    this.loadedDocs.set(file.name, doc)

    return { pageCount, pageTitle }
  }

  createSignatureFromStrokes(
    strokes: readonly SignatureStroke[],
    options: { width: number; height: number; color: string }
  ): string {
    return this.signatureManager.createFromStrokes(strokes, options)
  }

  createSignatureFromText(
    text: string,
    options: {
      fontFamily: string
      fontSize: number
      color: string
      width: number
      height: number
    }
  ): string {
    return this.signatureManager.createFromText(text, {
      ...options,
      backgroundColor: undefined,
    })
  }

  async createSignatureFromImage(imageDataUrl: string): Promise<string> {
    return this.signatureManager.resizeImageDataUrl(imageDataUrl, 400, 200)
  }

  placeField(
    type: SignatureTool,
    options: {
      pageIndex: number
      x: number
      y: number
      value?: string
      imageDataUrl?: string
      appearance?: Partial<SignatureAppearance>
      signerName?: string
    }
  ): PlacedField {
    return this.fieldManager.createField(type, options)
  }

  moveField(fieldId: string, x: number, y: number, pageIndex: number): PlacedField | null {
    const fields = this.getCurrentFields()
    const field = fields.find((f) => f.id === fieldId)
    if (!field) return null
    return this.fieldManager.moveField(field, x, y, pageIndex)
  }

  resizeField(fieldId: string, width: number, height: number): PlacedField | null {
    const fields = this.getCurrentFields()
    const field = fields.find((f) => f.id === fieldId)
    if (!field) return null
    return this.fieldManager.resizeField(field, width, height)
  }

  rotateField(fieldId: string, rotation: number): PlacedField | null {
    const fields = this.getCurrentFields()
    const field = fields.find((f) => f.id === fieldId)
    if (!field) return null
    return this.fieldManager.rotateField(field, rotation)
  }

  deleteField(_fieldId: string): boolean {
    return true
  }

  duplicateField(field: PlacedField): PlacedField {
    return {
      ...field,
      id: `field_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
      x: field.x + 20,
      y: field.y + 20,
      createdAt: Date.now(),
    }
  }

  alignField(fieldId: string, alignment: "left" | "center" | "right" | "top" | "middle" | "bottom"): PlacedField | null {
    const fields = this.getCurrentFields()
    const field = fields.find((f) => f.id === fieldId)
    if (!field) return null
    const aligned = this.fieldManager.alignFields([field], alignment)
    return aligned[0] ?? null
  }

  lockField(fieldId: string, locked: boolean): PlacedField | null {
    const fields = this.getCurrentFields()
    const field = fields.find((f) => f.id === fieldId)
    if (!field) return null
    return { ...field, locked }
  }

  moveFieldToPage(fieldId: string, pageIndex: number, pageCount: number): PlacedField | null {
    if (pageIndex < 0 || pageIndex >= pageCount) return null
    const fields = this.getCurrentFields()
    const field = fields.find((f) => f.id === fieldId)
    if (!field) return null
    return { ...field, pageIndex }
  }

  saveSignature(signature: Omit<SavedSignature, "id" | "createdAt">): SavedSignature {
    return this.signatureManager.saveSignature(signature)
  }

  loadSignatures(): readonly SavedSignature[] {
    return this.signatureManager.loadSignatures()
  }

  deleteSavedSignature(id: string): void {
    this.signatureManager.deleteSignature(id)
  }

  async createAuditTrail(documentBytes: Uint8Array): Promise<AuditTrail> {
    return this.auditTrailEngine.createTrail(documentBytes)
  }

  async addAuditEntry(
    trail: AuditTrail,
    action: string,
    signerName: string,
    signatureId?: string
  ): Promise<AuditTrail> {
    return this.auditTrailEngine.addEntry(trail, action, signerName, signatureId)
  }

  async exportPdf(
    file: File,
    fields: readonly PlacedField[],
    settings: SignExportSettings,
    signerName: string
  ): Promise<Blob> {
    return this.exportEngine.exportPdf(file, {
      fields,
      settings,
      signerName,
    })
  }

  async renderPageToCanvas(
    file: File,
    pageNumber: number,
    canvas: HTMLCanvasElement,
    scale = 1.5
  ): Promise<void> {
    const arrayBuffer = await file.arrayBuffer()

    const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer })
    const doc = await loadingTask.promise

    const page = await doc.getPage(pageNumber)
    const viewport = page.getViewport({ scale })

    canvas.height = viewport.height
    canvas.width = viewport.width

    const ctx = canvas.getContext("2d")
    if (!ctx) return

    await page.render({ canvasContext: ctx, viewport, canvas: null }).promise
  }

  private getCurrentFields(): readonly PlacedField[] {
    return []
  }

  get approvalWorkflow(): ApprovalWorkflowEngine {
    return this.approvalWorkflowEngine
  }

  dispose(): void {
    this.signatureManager.dispose()
    this.fieldManager.dispose()
    this.auditTrailEngine.dispose()
    this.exportEngine.dispose()
    this.approvalWorkflowEngine.dispose()
    this.loadedDocs.clear()
  }
}

export function createPdfSignatureEngine(): PdfSignatureEngine {
  return new ClientPdfSignatureEngine()
}
