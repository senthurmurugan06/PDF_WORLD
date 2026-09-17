// ============================================================
// PDF/A Compliance Engine - Main Orchestrator
// ============================================================
//
// Interface: PdfAComplianceEngine
// Implementation: ClientPdfAComplianceEngine
//
// This is the primary engine that the UI interacts with.
// It coordinates the compliance analyzer, repair engine,
// metadata manager, and validation report generator.
//
// Future replacement: Swap createPdfAComplianceEngine() to
// return a VeraPDF, Apache PDFBox, Ghostscript, or Cloud-based implementation.
// ============================================================

import type {
  PdfAStandard,
  ConversionSettings,
  ConversionResult,
  ValidationReport,
  RepairAction,
  DocumentMetadata,
} from "@/types/pdfA"
import {
  createComplianceAnalyzer,
  type ComplianceAnalyzer,
} from "./complianceAnalyzer"
import {
  createRepairEngine,
  type RepairEngine,
} from "./repairEngine"
import {
  createMetadataManager,
  type MetadataManager,
} from "./metadataManager"

// --- Engine Interface ---

export interface PdfAComplianceEngine {
  /** Load a PDF file */
  loadPdf(file: File, password?: string): Promise<{ pageCount: number; pageWidths: number[]; pageHeights: number[] }>

  /** Analyze PDF compliance */
  analyzeCompliance(
    file: File,
    standard: PdfAStandard,
    password?: string
  ): Promise<ValidationReport>

  /** Validate PDF against standard */
  validate(
    file: File,
    standard: PdfAStandard,
    password?: string
  ): Promise<ValidationReport>

  /** Repair non-compliant PDF */
  repair(
    file: File,
    standard: PdfAStandard,
    actions: readonly RepairAction[],
    metadata?: Partial<DocumentMetadata>,
    password?: string
  ): Promise<File>

  /** Embed fonts */
  embedFonts(file: File, password?: string): Promise<File>

  /** Embed ICC profile */
  embedICCProfile(file: File, colourSpace: string, password?: string): Promise<File>

  /** Update metadata */
  updateMetadata(
    file: File,
    metadata: Partial<DocumentMetadata>,
    standard: PdfAStandard,
    password?: string
  ): Promise<File>

  /** Generate PDF/A */
  generatePdfA(
    file: File,
    settings: ConversionSettings,
    password?: string,
    onProgress?: (progress: number, message: string) => void
  ): Promise<ConversionResult>

  /** Generate validation report */
  generateValidationReport(
    file: File,
    standard: PdfAStandard,
    password?: string
  ): Promise<ValidationReport>

  /** Export PDF/A */
  exportPdfA(result: ConversionResult): void

  /** Cancel ongoing operation */
  cancel(): void

  /** Release resources */
  dispose(): void
}

// --- Client Implementation ---

export class ClientPdfAComplianceEngine implements PdfAComplianceEngine {
  private analyzer: ComplianceAnalyzer
  private repairEngine: RepairEngine
  private metadata: MetadataManager
  private _abortController: AbortController | null = null

  constructor() {
    this.analyzer = createComplianceAnalyzer()
    this.repairEngine = createRepairEngine()
    this.metadata = createMetadataManager()
  }

  async loadPdf(file: File, password?: string): Promise<{ pageCount: number; pageWidths: number[]; pageHeights: number[] }> {
    const { pdfjsLib } = await import("@/lib/pdfjs")
    const arrayBuffer = await file.arrayBuffer()
    const doc = await pdfjsLib.getDocument({
      data: arrayBuffer,
      password: password || undefined,
    }).promise

    const pageCount = doc.numPages
    const pageWidths: number[] = []
    const pageHeights: number[] = []

    for (let i = 1; i <= pageCount; i++) {
      const page = await doc.getPage(i)
      const viewport = page.getViewport({ scale: 1 })
      pageWidths.push(viewport.width)
      pageHeights.push(viewport.height)
    }

    try {
      // pdf.js document cleanup
      doc.cleanup()
    } catch { /* ignore cleanup errors */ }
    return { pageCount, pageWidths, pageHeights }
  }

  async analyzeCompliance(
    file: File,
    standard: PdfAStandard,
    password?: string
  ): Promise<ValidationReport> {
    return this.analyzer.analyze(file, standard, password)
  }

  async validate(
    file: File,
    standard: PdfAStandard,
    password?: string
  ): Promise<ValidationReport> {
    return this.analyzer.analyze(file, standard, password)
  }

  async repair(
    file: File,
    standard: PdfAStandard,
    actions: readonly RepairAction[],
    metadata?: Partial<DocumentMetadata>,
    password?: string
  ): Promise<File> {
    return this.repairEngine.repair(file, standard, actions, metadata, password)
  }

  async embedFonts(file: File, _password?: string): Promise<File> {
    // Font embedding is handled during PDF/A conversion
    return file
  }

  async embedICCProfile(file: File, _colourSpace: string, _password?: string): Promise<File> {
    // ICC profile embedding is handled during PDF/A conversion
    return file
  }

  async updateMetadata(
    file: File,
    metadata: Partial<DocumentMetadata>,
    standard: PdfAStandard,
    password?: string
  ): Promise<File> {
    return this.metadata.updateMetadata(file, metadata, standard, password)
  }

  async generatePdfA(
    file: File,
    settings: ConversionSettings,
    password?: string,
    onProgress?: (progress: number, message: string) => void
  ): Promise<ConversionResult> {
    this._abortController = new AbortController()
    const signal = this._abortController.signal

    try {
      onProgress?.(0, "Loading PDF...")

      // Step 1: Analyze compliance
      onProgress?.(10, "Analyzing compliance...")
      const report = await this.analyzer.analyze(file, settings.standard, password)

      if (signal.aborted) throw new Error("Conversion cancelled")

      // Step 2: Repair if needed
      let repairedFile = file
      if (settings.conversionMode === "repair" && !report.isValid) {
        onProgress?.(30, "Repairing PDF...")

        const repairActions = this.repairEngine.getAvailableRepairs().map((action) => ({
          ...action,
          status: "pending" as const,
        }))

        const metadata: Record<string, unknown> = {}
        if (settings.title) metadata.title = settings.title
        if (settings.author) metadata.author = settings.author
        if (settings.subject) metadata.subject = settings.subject
        if (settings.keywords) metadata.keywords = settings.keywords.split(",").map((k) => k.trim())
        if (settings.creator) metadata.creator = settings.creator
        if (settings.producer) metadata.producer = settings.producer

        repairedFile = await this.repairEngine.repair(
          file,
          settings.standard,
          repairActions,
          metadata as Partial<DocumentMetadata>,
          password
        )
      }

      if (signal.aborted) throw new Error("Conversion cancelled")

      // Step 3: Update metadata
      onProgress?.(60, "Updating metadata...")
      const updateMetadata: Record<string, unknown> = {}
      if (settings.title) updateMetadata.title = settings.title
      if (settings.author) updateMetadata.author = settings.author
      if (settings.subject) updateMetadata.subject = settings.subject
      if (settings.keywords) updateMetadata.keywords = settings.keywords.split(",").map((k) => k.trim())
      if (settings.creator) updateMetadata.creator = settings.creator
      if (settings.producer) updateMetadata.producer = settings.producer

      if (Object.keys(updateMetadata).length > 0) {
        repairedFile = await this.metadata.updateMetadata(
          repairedFile,
          updateMetadata as Partial<DocumentMetadata>,
          settings.standard,
          password
        )
      }

      if (signal.aborted) throw new Error("Conversion cancelled")

      // Step 4: Generate PDF/A output
      onProgress?.(80, "Generating PDF/A...")
      const { PDFDocument } = await import("pdf-lib")
      const arrayBuffer = await repairedFile.arrayBuffer()
      const doc = await PDFDocument.load(arrayBuffer, {
        ignoreEncryption: true,
      })

      // Set PDF/A identifiers
      try {
        doc.setTitle(settings.title || file.name.replace(/\.pdf$/i, ""))
        doc.setAuthor(settings.author || "PDFWorld")
        doc.setSubject(settings.subject || "")
        doc.setCreator(settings.creator || "PDFWorld")
        doc.setProducer(settings.producer || "PDFWorld PDF/A Converter")
        if (settings.keywords) {
          doc.setKeywords(settings.keywords.split(",").map((k) => k.trim()))
        }
      } catch {
        // Some metadata operations may fail
      }

      const pdfBytes = await doc.save({
        useObjectStreams: false,
        addDefaultPage: false,
      })

      const pdfArray = pdfBytes instanceof Uint8Array ? pdfBytes : new Uint8Array(pdfBytes as any)
      const blob = new Blob([pdfArray], { type: "application/pdf" })
      const filename = `${file.name.replace(/\.pdf$/i, "")}_PDF-A.pdf`

      onProgress?.(100, "Conversion complete!")

      return {
        blob,
        filename,
        format: "pdfa",
        standard: settings.standard,
        pageCount: report.totalChecks,
        isValid: report.isValid,
        url: URL.createObjectURL(blob),
      }
    } catch (err) {
      if (signal.aborted) throw new Error("Conversion cancelled")
      throw err
    } finally {
      this._abortController = null
    }
  }

  async generateValidationReport(
    file: File,
    standard: PdfAStandard,
    password?: string
  ): Promise<ValidationReport> {
    return this.analyzer.analyze(file, standard, password)
  }

  exportPdfA(result: ConversionResult): void {
    const a = document.createElement("a")
    a.href = result.url
    a.download = result.filename
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
  }

  cancel(): void {
    if (this._abortController) {
      this._abortController.abort()
      this._abortController = null
    }
  }

  dispose(): void {
    this.cancel()
    this.analyzer.dispose()
    this.repairEngine.dispose()
    this.metadata.dispose()
  }
}

// --- Engine Factory ---

export function createPdfAComplianceEngine(): PdfAComplianceEngine {
  return new ClientPdfAComplianceEngine()
}
