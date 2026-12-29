// ============================================================
// AI Summarizer - Domain Types
// ============================================================

// --- AI Provider Types ---

export type AiProvider = "openai" | "gemini" | "claude" | "ollama" | "grok" | "groq"

export type AiModel = {
  readonly id: string
  readonly name: string
  readonly provider: AiProvider
  readonly maxTokens: number
  readonly supportsStreaming: boolean
}

export type AiProviderConfig = {
  readonly provider: AiProvider
  readonly apiKey: string
  readonly model: string
  readonly baseUrl?: string
  readonly temperature: number
  readonly maxTokens: number
  readonly streaming: boolean
}

// --- Document Types ---

export type DocumentStatus =
  | "idle"
  | "loading"
  | "loaded"
  | "extracting"
  | "ocr"
  | "chunking"
  | "ready"
  | "error"

export type DocumentFileInfo = {
  readonly id: string
  readonly file: File
  readonly name: string
  readonly size: number
  readonly status: DocumentStatus
  readonly error: string | null
  readonly pageCount: number
  readonly extractedPages: readonly ExtractedPage[]
  readonly bookmarks: readonly DocumentBookmark[]
  readonly metadata: DocumentMetadata | null
}

export type ExtractedPage = {
  readonly pageNumber: number
  readonly text: string
  readonly tables: readonly ExtractedTable[]
  readonly lists: readonly ExtractedList[]
  readonly headings: readonly ExtractedHeading[]
  readonly images: readonly ExtractedImageMeta[]
  readonly hasImages: boolean
  readonly textLength: number
}

export type ExtractedTable = {
  readonly rows: readonly (readonly string[])[]
  readonly rowIndex: number
}

export type ExtractedList = {
  readonly items: readonly string[]
  readonly ordered: boolean
}

export type ExtractedHeading = {
  readonly text: string
  readonly level: number
}

export type ExtractedImageMeta = {
  readonly width: number
  readonly height: number
  readonly alt?: string
}

export type DocumentBookmark = {
  readonly title: string
  readonly page: number
  readonly level: number
  readonly children: readonly DocumentBookmark[]
}

export type DocumentMetadata = {
  readonly title: string | null
  readonly author: string | null
  readonly subject: string | null
  readonly creator: string | null
  readonly producer: string | null
  readonly creationDate: string | null
  readonly modificationDate: string | null
  readonly pageCount: number
  readonly fileSize: number
}

// --- Chunk Types ---

export type DocumentChunk = {
  readonly id: string
  readonly index: number
  readonly pageStart: number
  readonly pageEnd: number
  readonly text: string
  readonly tokenEstimate: number
  readonly headings: readonly string[]
}

// --- Summary Types ---

export type SummaryType =
  | "short"
  | "medium"
  | "detailed"
  | "bullet"
  | "executive"
  | "academic"
  | "business"
  | "research"
  | "technical"
  | "chapter-wise"
  | "section-wise"

export type SummaryLength = "very-short" | "short" | "medium" | "long" | "comprehensive"

export type SummaryOutputFormat = "paragraph" | "bullets" | "report" | "structured" | "markdown"

export type SummaryLanguage =
  | "en"
  | "ta"
  | "hi"
  | "fr"
  | "de"
  | "es"
  | "ja"
  | "zh"

export type SummaryOptions = {
  readonly preserveHeadings: boolean
  readonly keepBulletPoints: boolean
  readonly includeTables: boolean
  readonly includeNumbers: boolean
  readonly includeDates: boolean
  readonly includeReferences: boolean
  readonly includeEquations: boolean
  readonly highlightImportantTopics: boolean
  readonly extractKeyFindings: boolean
  readonly extractRecommendations: boolean
}

export type SmartExtraction = {
  readonly topics: readonly string[]
  readonly keywords: readonly string[]
  readonly keyTakeaways: readonly string[]
  readonly actionItems: readonly string[]
  readonly definitions: readonly string[]
  readonly people: readonly string[]
  readonly organizations: readonly string[]
  readonly dates: readonly string[]
  readonly locations: readonly string[]
  readonly statistics: readonly string[]
}

export type SummaryResult = {
  readonly id: string
  readonly documentId: string
  readonly type: SummaryType
  readonly length: SummaryLength
  readonly language: SummaryLanguage
  readonly content: string
  readonly format: SummaryOutputFormat
  readonly smartExtraction: SmartExtraction
  readonly chunksProcessed: number
  readonly totalChunks: number
  readonly tokensUsed: number
  readonly generatedAt: string
  readonly duration: number
}

// --- Processing Types ---

export type ProcessingStatus =
  | "idle"
  | "extracting"
  | "ocr"
  | "chunking"
  | "analyzing"
  | "generating"
  | "completed"
  | "error"
  | "cancelled"

export type ProcessingProgress = {
  readonly status: ProcessingStatus
  readonly progress: number
  readonly message: string
  readonly currentStep: string
}

// --- History Types ---

export type SummaryHistoryEntry = {
  readonly id: string
  readonly documentName: string
  readonly documentId: string
  readonly summaryType: SummaryType
  readonly summaryLength: SummaryLength
  readonly language: SummaryLanguage
  readonly content: string
  readonly createdAt: string
}

// --- Export Types ---

export type ExportFormat = "txt" | "markdown" | "pdf" | "docx" | "html"

export type ExportSettings = {
  readonly format: ExportFormat
  readonly includeMetadata: boolean
  readonly includeTableOfContents: boolean
  readonly customFileName: string
}

// --- Store Types ---

export type AiSummarizerState = {
  readonly files: readonly DocumentFileInfo[]
  readonly selectedFileId: string | null
  readonly summaryType: SummaryType
  readonly summaryLength: SummaryLength
  readonly summaryLanguage: SummaryLanguage
  readonly summaryOptions: SummaryOptions
  readonly exportSettings: ExportSettings
  readonly providerConfig: AiProviderConfig
  readonly currentResult: SummaryResult | null
  readonly history: readonly SummaryHistoryEntry[]
  readonly progress: ProcessingProgress
  readonly isProcessing: boolean
  readonly error: string | null
  readonly showSettings: boolean
  readonly showExport: boolean
}

export type AiSummarizerActions = {
  readonly addFile: (file: File) => Promise<void>
  readonly removeFile: (id: string) => void
  readonly selectFile: (id: string) => void
  readonly clearFiles: () => void
  readonly setSummaryType: (type: SummaryType) => void
  readonly setSummaryLength: (length: SummaryLength) => void
  readonly setSummaryLanguage: (lang: SummaryLanguage) => void
  readonly setSummaryOptions: (options: Partial<SummaryOptions>) => void
  readonly setExportSettings: (settings: Partial<ExportSettings>) => void
  readonly setProviderConfig: (config: Partial<AiProviderConfig>) => void
  readonly generateSummary: () => Promise<void>
  readonly cancelGeneration: () => void
  readonly exportSummary: (format: ExportFormat) => Promise<void>
  readonly copyToClipboard: () => Promise<void>
  readonly clearResult: () => void
  readonly loadHistory: () => void
  readonly clearHistory: () => void
  readonly setShowSettings: (show: boolean) => void
  readonly setShowExport: (show: boolean) => void
  readonly retryExtraction: (fileId: string) => Promise<void>
  readonly reset: () => void
}

export type AiSummarizerStore = AiSummarizerState & {
  readonly actions: AiSummarizerActions
}

// --- Defaults ---

export const DEFAULT_SUMMARY_OPTIONS: SummaryOptions = {
  preserveHeadings: true,
  keepBulletPoints: true,
  includeTables: true,
  includeNumbers: true,
  includeDates: true,
  includeReferences: false,
  includeEquations: false,
  highlightImportantTopics: true,
  extractKeyFindings: true,
  extractRecommendations: true,
}

export const DEFAULT_EXPORT_SETTINGS: ExportSettings = {
  format: "markdown",
  includeMetadata: true,
  includeTableOfContents: true,
  customFileName: "",
}

// Default = inbuilt Groq (PDF World AI): backend key, visitors enter no
// API key and never need to open Settings. Own-key providers stay in Settings.
export const DEFAULT_PROVIDER_CONFIG: AiProviderConfig = {
  provider: "groq",
  apiKey: "",
  model: "openai/gpt-oss-120b",
  temperature: 0.3,
  maxTokens: 4096,
  streaming: true,
}

export const DEFAULT_PROCESSING_PROGRESS: ProcessingProgress = {
  status: "idle",
  progress: 0,
  message: "",
  currentStep: "",
}

export const DEFAULT_AI_SUMMARIZER_STATE: AiSummarizerState = {
  files: [],
  selectedFileId: null,
  summaryType: "medium",
  summaryLength: "medium",
  summaryLanguage: "en",
  summaryOptions: DEFAULT_SUMMARY_OPTIONS,
  exportSettings: DEFAULT_EXPORT_SETTINGS,
  providerConfig: DEFAULT_PROVIDER_CONFIG,
  currentResult: null,
  history: [],
  progress: DEFAULT_PROCESSING_PROGRESS,
  isProcessing: false,
  error: null,
  showSettings: false,
  showExport: false,
}

// --- Constants ---

export const SUMMARY_TYPE_LABELS: Record<SummaryType, string> = {
  short: "Short Summary",
  medium: "Medium Summary",
  detailed: "Detailed Summary",
  bullet: "Bullet Points",
  executive: "Executive Summary",
  academic: "Academic Summary",
  business: "Business Summary",
  research: "Research Summary",
  technical: "Technical Summary",
  "chapter-wise": "Chapter-wise",
  "section-wise": "Section-wise",
}

export const SUMMARY_LENGTH_LABELS: Record<SummaryLength, string> = {
  "very-short": "Very Short",
  short: "Short",
  medium: "Medium",
  long: "Long",
  comprehensive: "Comprehensive",
}

export const SUMMARY_LENGTH_TOKENS: Record<SummaryLength, number> = {
  "very-short": 200,
  short: 400,
  medium: 800,
  long: 1500,
  comprehensive: 3000,
}

export const LANGUAGE_LABELS: Record<SummaryLanguage, string> = {
  en: "English",
  ta: "Tamil",
  hi: "Hindi",
  fr: "French",
  de: "German",
  es: "Spanish",
  ja: "Japanese",
  zh: "Chinese",
}

export const PROVIDER_LABELS: Record<AiProvider, string> = {
  groq: "Groq (PDF World AI)",
  openai: "OpenAI",
  gemini: "Google Gemini",
  claude: "Anthropic Claude",
  ollama: "Ollama (Local)",
  grok: "Grok (xAI)",
}

export const DEFAULT_MODELS: Record<AiProvider, readonly AiModel[]> = {
  openai: [
    { id: "gpt-4o", name: "GPT-4o", provider: "openai", maxTokens: 128000, supportsStreaming: true },
    { id: "gpt-4o-mini", name: "GPT-4o Mini", provider: "openai", maxTokens: 128000, supportsStreaming: true },
    { id: "gpt-4-turbo", name: "GPT-4 Turbo", provider: "openai", maxTokens: 128000, supportsStreaming: true },
  ],
  gemini: [
    { id: "gemini-2.0-flash", name: "Gemini 2.0 Flash", provider: "gemini", maxTokens: 1000000, supportsStreaming: true },
    { id: "gemini-1.5-pro", name: "Gemini 1.5 Pro", provider: "gemini", maxTokens: 2000000, supportsStreaming: true },
  ],
  claude: [
    { id: "claude-sonnet-4-20250514", name: "Claude Sonnet 4", provider: "claude", maxTokens: 200000, supportsStreaming: true },
    { id: "claude-3-5-haiku-20241022", name: "Claude 3.5 Haiku", provider: "claude", maxTokens: 200000, supportsStreaming: true },
  ],
  grok: [
    { id: "grok-4.3", name: "Grok 4.3 (1M context, lower cost)", provider: "grok", maxTokens: 1000000, supportsStreaming: true },
    { id: "grok-4.7", name: "Grok 4.7 (flagship)", provider: "grok", maxTokens: 500000, supportsStreaming: true },
  ],
  groq: [
    { id: "openai/gpt-oss-120b", name: "GPT-OSS 120B (best quality)", provider: "groq", maxTokens: 131072, supportsStreaming: true },
    { id: "openai/gpt-oss-20b", name: "GPT-OSS 20B (fast)", provider: "groq", maxTokens: 131072, supportsStreaming: true },
  ],
  ollama: [
    { id: "llama3.1", name: "Llama 3.1", provider: "ollama", maxTokens: 128000, supportsStreaming: true },
    { id: "mistral", name: "Mistral", provider: "ollama", maxTokens: 32000, supportsStreaming: true },
    { id: "phi3", name: "Phi-3", provider: "ollama", maxTokens: 128000, supportsStreaming: true },
  ],
}

export const CHUNK_SIZES = {
  small: 1000,
  medium: 2000,
  large: 4000,
  overlap: 200,
} as const
