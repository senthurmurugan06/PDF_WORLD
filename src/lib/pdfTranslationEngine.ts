// ============================================================
// Translate PDF - PDF Translation Engine (Orchestrator)
// Composes all sub-engines for the translation workflow
// ============================================================

import type {
  AiProviderConfig,
  TranslationLanguage,
  TranslationMode,
  TranslationOptions,
  TranslationResult,
  TranslatePdfFileInfo,
  TranslatePdfMetadata,
  ExtractedBlock,
  TranslatedPage,
  TranslationChunk,
  OcrSettings,
  TranslateExportFormat,
  TranslateExportSettings,
} from "@/types/translatePdf"
import { generateId } from "@/utils/comparisonUtils"
import {
  createLanguageDetectionEngine,
  type LanguageDetectionEngine,
} from "./languageDetectionEngine"
import {
  createTranslationEngine,
  type TranslationEngine,
} from "./translationEngine"
import {
  createOcrProcessingEngine,
  type OcrProcessingEngine,
} from "./ocrProcessingEngine"
import {
  createLayoutReconstructionEngine,
  type LayoutReconstructionEngine,
} from "./layoutReconstructionEngine"
import {
  createTranslateExportEngine,
  type TranslateExportEngine,
} from "./translateExportEngine"
import {
  createWorkflowEngine,
  type WorkflowEngine,
} from "./workflowEngine"
import * as pdfjsLib from "pdfjs-dist"

export interface PdfTranslationEngine {
  loadPdf(
    file: File,
    onProgress?: (progress: number, message: string) => void,
    signal?: AbortSignal
  ): Promise<TranslatePdfFileInfo>
  detectLanguage(
    pages: readonly { text: string }[]
  ): Promise<TranslationLanguage>
  detectScannedPages(
    file: File,
    onProgress?: (progress: number, message: string) => void,
    signal?: AbortSignal
  ): Promise<readonly number[]>
  runOcr(
    file: File,
    pageNumbers: readonly number[],
    settings: OcrSettings,
    onProgress?: (progress: number, message: string) => void,
    signal?: AbortSignal
  ): Promise<readonly { pageNumber: number; text: string }[]>
  extractText(
    file: File,
    onProgress?: (progress: number, message: string) => void,
    signal?: AbortSignal
  ): Promise<readonly ExtractedBlock[]>
  chunkAndTranslate(
    blocks: readonly ExtractedBlock[],
    config: AiProviderConfig,
    sourceLanguage: TranslationLanguage,
    targetLanguage: TranslationLanguage,
    mode: TranslationMode,
    options: TranslationOptions,
    onProgress?: (progress: number, message: string) => void,
    signal?: AbortSignal
  ): Promise<TranslationResult>
  rebuildPdf(
    pages: readonly TranslatedPage[],
    originalFile: File,
    onProgress?: (progress: number, message: string) => void,
    signal?: AbortSignal
  ): Promise<Blob>
  exportTranslation(
    result: TranslationResult,
    metadata: TranslatePdfMetadata | null,
    settings: TranslateExportSettings,
    format: TranslateExportFormat
  ): Promise<Blob>
  copyToClipboard(content: string): Promise<void>
  getHistory(): readonly import("@/types/translatePdf").TranslationHistoryEntry[]
  clearHistory(): void
  cancel(): void
  dispose(): void
}

class ClientPdfTranslationEngine implements PdfTranslationEngine {
  private langDetector: LanguageDetectionEngine
  private translator: TranslationEngine
  private ocrEngine: OcrProcessingEngine
  private layoutEngine: LayoutReconstructionEngine
  private exporter: TranslateExportEngine
  private workflow: WorkflowEngine
  private cancelled = false
  private history: import("@/types/translatePdf").TranslationHistoryEntry[] = []

  constructor() {
    this.langDetector = createLanguageDetectionEngine()
    this.translator = createTranslationEngine()
    this.ocrEngine = createOcrProcessingEngine()
    this.layoutEngine = createLayoutReconstructionEngine()
    this.exporter = createTranslateExportEngine()
    this.workflow = createWorkflowEngine()
    this.loadHistory()
  }

  async loadPdf(
    file: File,
    onProgress?: (progress: number, message: string) => void,
    signal?: AbortSignal
  ): Promise<TranslatePdfFileInfo> {
    onProgress?.(0, "Loading PDF...")

    const arrayBuffer = await file.arrayBuffer()
    const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise
    const totalPages = pdf.numPages

    onProgress?.(30, "Extracting metadata...")
    const metadata = await this.extractMetadata(file)

    onProgress?.(60, "Extracting text...")
    const blocks = await this.extractText(file, (p, msg) => {
      onProgress?.(60 + p * 0.3, msg)
    }, signal)

    const pagesByNumber = new Map<number, ExtractedBlock[]>()
    for (const block of blocks) {
      const existing = pagesByNumber.get(block.pageIndex + 1) || []
      existing.push(block)
      pagesByNumber.set(block.pageIndex + 1, existing)
    }

    const pages: TranslatedPage[] = []
    for (let i = 1; i <= totalPages; i++) {
      const pageBlocks = pagesByNumber.get(i) || []
      pages.push({
        pageNumber: i,
        originalText: pageBlocks.map((b) => b.text).join(" "),
        translatedText: "",
        blocks: pageBlocks,
        hasImages: false,
        textLength: pageBlocks.reduce((sum, b) => sum + b.text.length, 0),
      })
    }

    onProgress?.(100, "PDF loaded")

    return {
      id: `doc_${generateId()}`,
      file,
      name: file.name,
      size: file.size,
      status: "loaded",
      error: null,
      pageCount: totalPages,
      detectedLanguage: null,
      extractedPages: pages,
      metadata,
    }
  }

  async detectLanguage(
    pages: readonly { text: string }[]
  ): Promise<TranslationLanguage> {
    return this.langDetector.detectLanguageFromPages(pages)
  }

  async detectScannedPages(
    file: File,
    onProgress?: (progress: number, message: string) => void,
    signal?: AbortSignal
  ): Promise<readonly number[]> {
    return this.ocrEngine.detectScannedPages(file, onProgress, signal)
  }

  async runOcr(
    file: File,
    pageNumbers: readonly number[],
    settings: OcrSettings,
    onProgress?: (progress: number, message: string) => void,
    signal?: AbortSignal
  ): Promise<readonly { pageNumber: number; text: string }[]> {
    return this.ocrEngine.runOcrOnPages(file, pageNumbers, settings, onProgress, signal)
  }

  async extractText(
    file: File,
    onProgress?: (progress: number, message: string) => void,
    signal?: AbortSignal
  ): Promise<readonly ExtractedBlock[]> {
    this.cancelled = false
    const arrayBuffer = await file.arrayBuffer()
    const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise
    const totalPages = pdf.numPages
    const allBlocks: ExtractedBlock[] = []

    for (let i = 1; i <= totalPages; i++) {
      if (this.cancelled || signal?.aborted) {
        throw new Error("Extraction cancelled")
      }

      onProgress?.(
        (i / totalPages) * 100,
        `Extracting page ${i} of ${totalPages}...`
      )

      const page = await pdf.getPage(i)
      const content = await page.getTextContent() as unknown as { items: readonly { str: string; transform: readonly number[]; width: number; height: number; hasEOL: boolean }[] }

      let currentBlock: ExtractedBlock | null = null

      for (const item of content.items) {
        const itemText = "str" in item ? item.str : ""
        if (!itemText.trim()) continue

        const transform = item.transform
        const x = typeof transform[4] === "number" ? transform[4] : 0
        const y = typeof transform[5] === "number" ? transform[5] : 0
        const fontSize = typeof transform[0] === "number" ? Math.abs(transform[0]) : 12

        if (currentBlock && Math.abs(currentBlock.y - y) < fontSize * 1.5) {
          const blockText: string = currentBlock.text
          const blockWidth: number = currentBlock.width
          const blockX: number = currentBlock.x
          currentBlock = {
            id: currentBlock.id,
            type: currentBlock.type,
            text: blockText + " " + itemText,
            level: currentBlock.level,
            pageIndex: currentBlock.pageIndex,
            x: blockX,
            y: currentBlock.y,
            width: Math.max(blockWidth, x + item.width - blockX),
            height: currentBlock.height,
            fontSize: currentBlock.fontSize,
            fontFamily: currentBlock.fontFamily,
            isBold: currentBlock.isBold,
            isItalic: currentBlock.isItalic,
          }
        } else {
          if (currentBlock) allBlocks.push(currentBlock)
          currentBlock = {
            id: `block_${generateId()}`,
            type: this.detectBlockType(itemText, fontSize),
            text: itemText,
            pageIndex: i - 1,
            x,
            y,
            width: item.width,
            height: item.height,
            fontSize,
            fontFamily: "Helvetica",
            isBold: fontSize > 14,
            isItalic: false,
          }
        }
      }

      if (currentBlock) allBlocks.push(currentBlock)
    }

    return allBlocks
  }

  async chunkAndTranslate(
    blocks: readonly ExtractedBlock[],
    config: AiProviderConfig,
    sourceLanguage: TranslationLanguage,
    targetLanguage: TranslationLanguage,
    mode: TranslationMode,
    options: TranslationOptions,
    onProgress?: (progress: number, message: string) => void,
    signal?: AbortSignal
  ): Promise<TranslationResult> {
    this.cancelled = false
    const startTime = Date.now()

    const chunks = this.createChunks(blocks)

    onProgress?.(5, `Processing ${chunks.length} chunks...`)

    const translatedChunks = await this.translator.translateChunks(
      chunks,
      config,
      sourceLanguage,
      targetLanguage,
      mode,
      options,
      (p, msg) => onProgress?.(5 + p * 0.85, msg),
      signal
    )

    if (this.cancelled || signal?.aborted) {
      throw new Error("Translation cancelled")
    }

    onProgress?.(90, "Building translation result...")

    const pagesByNumber = new Map<number, TranslatedPage>()
    for (const chunk of translatedChunks) {
      for (let p = chunk.pageStart; p <= chunk.pageEnd; p++) {
        const existing = pagesByNumber.get(p)
        if (existing) {
          pagesByNumber.set(p, {
            ...existing,
            originalText: existing.originalText + " " + chunk.originalText,
            translatedText: existing.translatedText + " " + chunk.translatedText,
          })
        } else {
          pagesByNumber.set(p, {
            pageNumber: p,
            originalText: chunk.originalText,
            translatedText: chunk.translatedText,
            blocks: chunk.blocks,
            hasImages: false,
            textLength: chunk.originalText.length,
          })
        }
      }
    }

    const pages = Array.from(pagesByNumber.values()).sort(
      (a, b) => a.pageNumber - b.pageNumber
    )

    onProgress?.(100, "Translation complete")

    const result: TranslationResult = {
      id: `trans_${generateId()}`,
      documentId: blocks[0]?.id || "unknown",
      sourceLanguage,
      targetLanguage,
      mode,
      pages,
      chunksProcessed: translatedChunks.length,
      totalChunks: chunks.length,
      tokensUsed: translatedChunks.reduce(
        (sum, c) => sum + Math.ceil(c.originalText.split(/\s+/).length * 1.33),
        0
      ),
      generatedAt: new Date().toISOString(),
      duration: (Date.now() - startTime) / 1000,
    }

    this.addToHistory(result)
    return result
  }

  async rebuildPdf(
    pages: readonly TranslatedPage[],
    originalFile: File,
    onProgress?: (progress: number, message: string) => void,
    signal?: AbortSignal
  ): Promise<Blob> {
    return this.layoutEngine.rebuildPdf(pages, originalFile, onProgress, signal)
  }

  async exportTranslation(
    result: TranslationResult,
    metadata: TranslatePdfMetadata | null,
    settings: TranslateExportSettings,
    format: TranslateExportFormat
  ): Promise<Blob> {
    return this.exporter.exportTranslation(result, metadata, settings, format)
  }

  async copyToClipboard(content: string): Promise<void> {
    await this.exporter.copyToClipboard(content)
  }

  getHistory(): readonly import("@/types/translatePdf").TranslationHistoryEntry[] {
    return this.history
  }

  clearHistory(): void {
    this.history = []
    try {
      localStorage.removeItem("pdfworld-translate-history")
    } catch {
      // Ignore
    }
  }

  cancel(): void {
    this.cancelled = true
    this.langDetector.cancel()
    this.translator.cancel()
    this.ocrEngine.cancel()
    this.layoutEngine.cancel()
  }

  dispose(): void {
    this.cancelled = false
    this.langDetector.dispose()
    this.translator.dispose()
    this.ocrEngine.dispose()
    this.layoutEngine.dispose()
    this.exporter.dispose()
    this.workflow.dispose()
  }

  private async extractMetadata(file: File): Promise<TranslatePdfMetadata> {
    const arrayBuffer = await file.arrayBuffer()
    const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise
    const metadata = await pdf.getMetadata()
    const info = metadata.info as Record<string, string | number | null> | undefined

    return {
      title: (info?.Title as string) ?? null,
      author: (info?.Author as string) ?? null,
      subject: (info?.Subject as string) ?? null,
      creator: (info?.Creator as string) ?? null,
      producer: (info?.Producer as string) ?? null,
      creationDate: info?.CreationDate ? String(info.CreationDate) : null,
      modificationDate: info?.ModDate ? String(info.ModDate) : null,
      pageCount: pdf.numPages,
      fileSize: file.size,
    }
  }

  private detectBlockType(
    text: string,
    fontSize: number
  ): ExtractedBlock["type"] {
    if (text.match(/^#{1,6}\s/)) return "heading"
    if (text.match(/^[-•*]\s/)) return "list"
    if (text.match(/^\d+[.)]\s/)) return "list"
    if (text.match(/^\|.*\|/)) return "table"
    if (fontSize > 16) return "heading"
    if (text.length < 50 && text.endsWith(":")) return "caption"
    return "paragraph"
  }

  private createChunks(
    blocks: readonly ExtractedBlock[],
    // 2000 chars (~500 input tokens) fits Groq free 8K TPM far
    // better than 3000; trade-off is more chunks (requests) per doc.
    chunkSize = 2000,
    overlap = 150
  ): readonly TranslationChunk[] {
    const chunks: TranslationChunk[] = []
    let currentText = ""
    let currentBlocks: ExtractedBlock[] = []
    let pageStart = 1
    let index = 0

    for (const block of blocks) {
      if (currentText.length + block.text.length > chunkSize && currentText.length > 0) {
        chunks.push({
          id: `chunk_${generateId()}`,
          index,
          pageStart,
          pageEnd: block.pageIndex + 1,
          originalText: currentText,
          translatedText: "",
          blocks: currentBlocks,
          tokenEstimate: Math.ceil(currentText.split(/\s+/).length * 1.33),
          status: "pending",
        })

        const overlapText = currentText.slice(-overlap)
        currentText = overlapText + " " + block.text
        currentBlocks = [block]
        pageStart = block.pageIndex + 1
        index++
      } else {
        if (!currentText) pageStart = block.pageIndex + 1
        currentText += (currentText ? " " : "") + block.text
        currentBlocks.push(block)
      }
    }

    if (currentText.trim()) {
      chunks.push({
        id: `chunk_${generateId()}`,
        index,
        pageStart,
        pageEnd: blocks.length > 0 ? blocks[blocks.length - 1].pageIndex + 1 : 1,
        originalText: currentText,
        translatedText: "",
        blocks: currentBlocks,
        tokenEstimate: Math.ceil(currentText.split(/\s+/).length * 1.33),
        status: "pending",
      })
    }

    return chunks
  }

  private loadHistory(): void {
    try {
      const stored = localStorage.getItem("pdfworld-translate-history")
      if (stored) {
        this.history = JSON.parse(stored) as import("@/types/translatePdf").TranslationHistoryEntry[]
      }
    } catch {
      this.history = []
    }
  }

  private addToHistory(result: TranslationResult): void {
    const entry: import("@/types/translatePdf").TranslationHistoryEntry = {
      id: result.id,
      documentName: "Translated Document",
      documentId: result.documentId,
      sourceLanguage: result.sourceLanguage,
      targetLanguage: result.targetLanguage,
      mode: result.mode,
      createdAt: result.generatedAt,
    }
    this.history = [entry, ...this.history.slice(0, 49)]
    try {
      localStorage.setItem("pdfworld-translate-history", JSON.stringify(this.history))
    } catch {
      // Ignore
    }
  }
}

export function createPdfTranslationEngine(): PdfTranslationEngine {
  return new ClientPdfTranslationEngine()
}
