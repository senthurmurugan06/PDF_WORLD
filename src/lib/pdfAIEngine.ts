// ============================================================
// AI Summarizer - PDF AI Engine (Orchestrator)
// Composes all sub-engines for the AI summarizer workflow
// ============================================================

import type {
  AiProviderConfig,
  SummaryType,
  SummaryLength,
  SummaryLanguage,
  SummaryOptions,
  SummaryResult,
  SmartExtraction,
  DocumentFileInfo,
  ExtractedPage,
  DocumentChunk,
  ExportFormat,
  ExportSettings,
} from "@/types/aiSummarizer"
import { generateId } from "@/utils/comparisonUtils"
import { createDocumentParser, type PdfMarkdownDocumentParser } from "./documentParser"
import { createChunkEngine, type ChunkEngine } from "./chunkEngine"
import { createSummaryEngine, type SummaryEngine } from "./summaryEngine"
import { createPromptEngine, type PromptEngine } from "./promptEngine"
import { createExportEngine, type ExportEngine } from "./exportEngine"
import { createConversationMemory, type ConversationMemory } from "./conversationMemory"

export interface PdfAIEngine {
  loadPdf(
    file: File,
    onProgress?: (progress: number, message: string) => void,
    signal?: AbortSignal
  ): Promise<DocumentFileInfo>
  extractText(
    file: File,
    onProgress?: (progress: number, message: string) => void,
    signal?: AbortSignal
  ): Promise<readonly ExtractedPage[]>
  detectOcrNeeded(file: File): Promise<boolean>
  chunkDocument(pages: readonly ExtractedPage[]): readonly DocumentChunk[]
  generateSummary(
    chunks: readonly DocumentChunk[],
    config: AiProviderConfig,
    summaryType: SummaryType,
    summaryLength: SummaryLength,
    language: SummaryLanguage,
    options: SummaryOptions,
    metadata?: { title?: string | null; author?: string | null },
    onProgress?: (progress: number, message: string) => void,
    signal?: AbortSignal
  ): Promise<SummaryResult>
  generateSmartExtraction(
    text: string,
    config: AiProviderConfig,
    language: SummaryLanguage,
    signal?: AbortSignal
  ): Promise<SmartExtraction>
  exportSummary(
    result: SummaryResult,
    format: ExportFormat,
    settings: ExportSettings,
    metadata?: { title?: string | null; author?: string | null; pageCount?: number; fileSize?: number }
  ): Promise<Blob>
  copyToClipboard(content: string): Promise<void>
  getHistory(): readonly import("@/types/aiSummarizer").SummaryHistoryEntry[]
  clearHistory(): void
  cancel(): void
  dispose(): void
}

class ClientPdfAIEngine implements PdfAIEngine {
  private parser: PdfMarkdownDocumentParser
  private chunker: ChunkEngine
  private summarizer: SummaryEngine
  private promptEngine: PromptEngine
  private exporter: ExportEngine
  private memory: ConversationMemory
  private cancelled = false

  constructor() {
    this.parser = createDocumentParser()
    this.chunker = createChunkEngine()
    this.summarizer = createSummaryEngine()
    this.promptEngine = createPromptEngine()
    this.exporter = createExportEngine()
    this.memory = createConversationMemory()
  }

  async loadPdf(
    file: File,
    onProgress?: (progress: number, message: string) => void,
    signal?: AbortSignal
  ): Promise<DocumentFileInfo> {
    onProgress?.(0, "Loading PDF...")

    const [metadata, pages] = await Promise.all([
      this.parser.extractMetadata(file),
      this.parser.extractPages(
        file,
        (p) => onProgress?.(Math.round((p.current / p.total) * 100), p.message),
        signal
      ),
    ])

    onProgress?.(100, "PDF loaded")

    // Map PdfMarkdown ExtractedPage to AI Summarizer ExtractedPage
    const mappedPages = pages.map((p) => ({
      pageNumber: p.pageIndex + 1,
      text: p.textItems.map((t) => t.text).join(" "),
      width: p.width,
      height: p.height,
      tables: [] as readonly { rows: string[][]; columns: number }[],
      lists: [] as readonly { type: "bullet" | "numbered"; items: string[] }[],
      headings: [],
      images: [] as readonly { x: number; y: number; width: number; height: number }[],
      hasText: p.hasText,
      hasImages: p.hasImages,
      textLength: p.textItems.map((t) => t.text).join(" ").length,
    })) as unknown as readonly ExtractedPage[]

    return {
      id: `doc_${generateId()}`,
      file,
      name: file.name,
      size: file.size,
      status: "loaded",
      error: null,
      pageCount: metadata.pageCount,
      extractedPages: mappedPages,
      bookmarks: [],
      metadata: metadata as unknown as import("@/types/aiSummarizer").DocumentMetadata,
    }
  }

  async extractText(
    file: File,
    onProgress?: (progress: number, message: string) => void,
    signal?: AbortSignal
  ): Promise<readonly ExtractedPage[]> {
    const pages = await this.parser.extractPages(
      file,
      (p) => onProgress?.(Math.round((p.current / p.total) * 100), p.message),
      signal
    )
    return pages.map((p) => ({
      pageNumber: p.pageIndex + 1,
      text: p.textItems.map((t) => t.text).join(" "),
      width: p.width,
      height: p.height,
      tables: [],
      lists: [],
      headings: [],
      images: [],
      hasText: p.hasText,
      hasImages: p.hasImages,
      textLength: p.textItems.map((t) => t.text).join(" ").length,
    })) as unknown as readonly ExtractedPage[]
  }

  async detectOcrNeeded(file: File): Promise<boolean> {
    return this.parser.detectOcrNeeded(file)
  }

  chunkDocument(pages: readonly ExtractedPage[]): readonly DocumentChunk[] {
    return this.chunker.chunkPages(pages)
  }

  async generateSummary(
    chunks: readonly DocumentChunk[],
    config: AiProviderConfig,
    summaryType: SummaryType,
    summaryLength: SummaryLength,
    language: SummaryLanguage,
    options: SummaryOptions,
    metadata?: { title?: string | null; author?: string | null },
    onProgress?: (progress: number, message: string) => void,
    signal?: AbortSignal
  ): Promise<SummaryResult> {
    this.cancelled = false
    const startTime = Date.now()

    onProgress?.(5, "Building prompt...")

    const fullText = chunks.map((c) => c.text).join("\n\n")
    const prompt = this.promptEngine.buildSummaryPrompt(
      fullText,
      summaryType,
      summaryLength,
      language,
      options,
      metadata
    )

    onProgress?.(10, "Generating summary...")

    const content = await this.summarizer.generateSummary(
      chunks,
      config,
      summaryType,
      summaryLength,
      language,
      options,
      prompt,
      (progress, message) => {
        onProgress?.(10 + progress * 0.8, message)
      },
      signal
    )

    if (this.cancelled || signal?.aborted) {
      throw new Error("Summary generation cancelled")
    }

    onProgress?.(90, "Extracting key information...")

    // Extract from the summary, not the full text again: re-sending up
    // to 8000 chars was a second token-heavy call in the same minute
    // and a direct cause of Groq free-tier 429s (8K TPM). Trade-off:
    // entities only in the document but absent from the summary can
    // be missed.
    const smartExtractionPrompt = this.promptEngine.buildSmartExtractionPrompt(
      content,
      language
    )

    let smartExtraction: SmartExtraction
    try {
      smartExtraction = await this.summarizer.generateSmartExtraction(
        content,
        config,
        smartExtractionPrompt,
        signal
      )
    } catch {
      smartExtraction = {
        topics: [],
        keywords: [],
        keyTakeaways: [],
        actionItems: [],
        definitions: [],
        people: [],
        organizations: [],
        dates: [],
        locations: [],
        statistics: [],
      }
    }

    onProgress?.(100, "Summary complete")

    const result: SummaryResult = {
      id: `summary_${generateId()}`,
      documentId: chunks[0]?.id || "unknown",
      type: summaryType,
      length: summaryLength,
      language,
      content,
      format: "markdown",
      smartExtraction,
      chunksProcessed: chunks.length,
      totalChunks: chunks.length,
      tokensUsed: this.estimateTokens(content),
      generatedAt: new Date().toISOString(),
      duration: (Date.now() - startTime) / 1000,
    }

    this.memory.addEntry({
      id: result.id,
      documentName: metadata?.title || "Untitled",
      documentId: result.documentId,
      summaryType,
      summaryLength,
      language,
      content,
      createdAt: result.generatedAt,
    })

    return result
  }

  async generateSmartExtraction(
    text: string,
    config: AiProviderConfig,
    language: SummaryLanguage,
    signal?: AbortSignal
  ): Promise<SmartExtraction> {
    const prompt = this.promptEngine.buildSmartExtractionPrompt(text, language)
    return this.summarizer.generateSmartExtraction(text, config, prompt, signal)
  }

  async exportSummary(
    result: SummaryResult,
    format: ExportFormat,
    settings: ExportSettings,
    metadata?: { title?: string | null; author?: string | null; pageCount?: number; fileSize?: number }
  ): Promise<Blob> {
    const fullMetadata = metadata
      ? {
          title: metadata.title || null,
          author: metadata.author || null,
          subject: null,
          creator: null,
          producer: null,
          creationDate: null,
          modificationDate: null,
          pageCount: metadata.pageCount || 0,
          fileSize: metadata.fileSize || 0,
        }
      : null

    return this.exporter.exportSummary(result, fullMetadata, settings, format)
  }

  async copyToClipboard(content: string): Promise<void> {
    await navigator.clipboard.writeText(content)
  }

  getHistory(): readonly import("@/types/aiSummarizer").SummaryHistoryEntry[] {
    return this.memory.getHistory()
  }

  clearHistory(): void {
    this.memory.clear()
  }

  cancel(): void {
    this.cancelled = true
    this.summarizer.cancel()
  }

  dispose(): void {
    this.cancelled = false
    this.parser.dispose()
    this.chunker.dispose()
    this.summarizer.dispose()
    this.promptEngine.dispose()
    this.exporter.dispose()
    this.memory.dispose()
  }

  private estimateTokens(text: string): number {
    return Math.ceil(text.split(/\s+/).length * 1.33)
  }
}

export function createPdfAIEngine(): PdfAIEngine {
  return new ClientPdfAIEngine()
}
