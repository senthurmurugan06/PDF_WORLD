// ============================================================
// Translate PDF - Domain Types
// ============================================================

import type { AiProviderConfig } from "@/types/aiSummarizer"

export type { AiProviderConfig }

// --- Language Types ---

export type TranslationLanguage =
  | "auto"
  | "en" | "ta" | "hi" | "fr" | "de" | "es" | "pt"
  | "zh" | "ja" | "ko" | "ar" | "ru" | "it"
  | "nl" | "pl" | "th" | "vi" | "id" | "tr"
  | "uk" | "cs" | "sv" | "da" | "fi" | "no"
  | "el" | "he" | "ro" | "hu" | "bg" | "hr"
  | "sk" | "sl" | "lt" | "lv" | "et" | "fa"
  | "ms" | "bn" | "sw" | "tl"

export type TranslationMode =
  | "standard"
  | "high-quality"
  | "technical"
  | "business"
  | "legal"
  | "medical"
  | "academic"
  | "literal"
  | "context-aware"

export type TranslationDirection = {
  readonly source: TranslationLanguage
  readonly target: TranslationLanguage
}

// --- Document Types ---

export type TranslatePdfFileStatus =
  | "idle"
  | "loading"
  | "loaded"
  | "detecting"
  | "ocr"
  | "extracting"
  | "translating"
  | "completed"
  | "error"

export type TranslatePdfFileInfo = {
  readonly id: string
  readonly file: File
  readonly name: string
  readonly size: number
  readonly status: TranslatePdfFileStatus
  readonly error: string | null
  readonly pageCount: number
  readonly detectedLanguage: TranslationLanguage | null
  readonly extractedPages: readonly TranslatedPage[]
  readonly metadata: TranslatePdfMetadata | null
}

export type TranslatePdfMetadata = {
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

// --- Extraction Types ---

export type ExtractedBlock = {
  readonly id: string
  readonly type: "paragraph" | "heading" | "list" | "table" | "caption" | "footnote" | "page-number"
  readonly text: string
  readonly level?: number
  readonly pageIndex: number
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
  readonly fontSize: number
  readonly fontFamily: string
  readonly isBold: boolean
  readonly isItalic: boolean
}

export type ExtractedTableRow = readonly (readonly string[])[]

export type TranslatedPage = {
  readonly pageNumber: number
  readonly originalText: string
  readonly translatedText: string
  readonly blocks: readonly ExtractedBlock[]
  readonly hasImages: boolean
  readonly textLength: number
}

// --- Translation Chunk Types ---

export type TranslationChunk = {
  readonly id: string
  readonly index: number
  readonly pageStart: number
  readonly pageEnd: number
  readonly originalText: string
  readonly translatedText: string
  readonly blocks: readonly ExtractedBlock[]
  readonly tokenEstimate: number
  readonly status: "pending" | "translating" | "completed" | "error"
}

// --- Translation Result Types ---

export type TranslationResult = {
  readonly id: string
  readonly documentId: string
  readonly sourceLanguage: TranslationLanguage
  readonly targetLanguage: TranslationLanguage
  readonly mode: TranslationMode
  readonly pages: readonly TranslatedPage[]
  readonly chunksProcessed: number
  readonly totalChunks: number
  readonly tokensUsed: number
  readonly generatedAt: string
  readonly duration: number
}

// --- Processing Types ---

export type TranslateProcessingStatus =
  | "idle"
  | "loading"
  | "detecting"
  | "ocr"
  | "extracting"
  | "chunking"
  | "translating"
  | "rebuilding"
  | "completed"
  | "error"
  | "cancelled"

export type TranslateProcessingProgress = {
  readonly status: TranslateProcessingStatus
  readonly progress: number
  readonly message: string
  readonly currentStep: string
}

// --- Translation Options ---

export type TranslationOptions = {
  readonly preserveFormatting: boolean
  readonly translateComments: boolean
  readonly translateFormLabels: boolean
  readonly translateMetadata: boolean
  readonly preserveProperNames: boolean
  readonly keepNumbers: boolean
  readonly keepDates: boolean
  readonly keepUrls: boolean
}

// --- History Types ---

export type TranslationHistoryEntry = {
  readonly id: string
  readonly documentName: string
  readonly documentId: string
  readonly sourceLanguage: TranslationLanguage
  readonly targetLanguage: TranslationLanguage
  readonly mode: TranslationMode
  readonly createdAt: string
}

// --- Export Types ---

export type TranslateExportFormat = "pdf" | "docx" | "txt" | "markdown" | "html"

export type TranslateExportSettings = {
  readonly format: TranslateExportFormat
  readonly includeMetadata: boolean
  readonly customFileName: string
}

// --- OCR Types ---

export type OcrSettings = {
  readonly enabled: boolean
  readonly language: string
  readonly confidence: number
}

// --- Store Types ---

export type TranslatePdfState = {
  readonly files: readonly TranslatePdfFileInfo[]
  readonly selectedFileId: string | null
  readonly sourceLanguage: TranslationLanguage
  readonly targetLanguage: TranslationLanguage
  readonly translationMode: TranslationMode
  readonly translationOptions: TranslationOptions
  readonly ocrSettings: OcrSettings
  readonly exportSettings: TranslateExportSettings
  readonly providerConfig: AiProviderConfig
  readonly currentResult: TranslationResult | null
  readonly history: readonly TranslationHistoryEntry[]
  readonly progress: TranslateProcessingProgress
  readonly isProcessing: boolean
  readonly error: string | null
  readonly showSettings: boolean
  readonly showExport: boolean
}

export type TranslatePdfActions = {
  readonly addFile: (file: File) => Promise<void>
  readonly removeFile: (id: string) => void
  readonly selectFile: (id: string) => void
  readonly clearFiles: () => void
  readonly setSourceLanguage: (lang: TranslationLanguage) => void
  readonly setTargetLanguage: (lang: TranslationLanguage) => void
  readonly swapLanguages: () => void
  readonly setTranslationMode: (mode: TranslationMode) => void
  readonly setTranslationOptions: (options: Partial<TranslationOptions>) => void
  readonly setOcrSettings: (settings: Partial<OcrSettings>) => void
  readonly setExportSettings: (settings: Partial<TranslateExportSettings>) => void
  readonly setProviderConfig: (config: Partial<AiProviderConfig>) => void
  readonly translate: () => Promise<void>
  readonly cancelTranslation: () => void
  readonly exportTranslation: (format: TranslateExportFormat) => Promise<void>
  readonly copyToClipboard: () => Promise<void>
  readonly clearResult: () => void
  readonly loadHistory: () => void
  readonly clearHistory: () => void
  readonly setShowSettings: (show: boolean) => void
  readonly setShowExport: (show: boolean) => void
  readonly retryExtraction: (fileId: string) => Promise<void>
  readonly reset: () => void
}

export type TranslatePdfStore = TranslatePdfState & {
  readonly actions: TranslatePdfActions
}

// --- Defaults ---

export const DEFAULT_TRANSLATION_OPTIONS: TranslationOptions = {
  preserveFormatting: true,
  translateComments: false,
  translateFormLabels: true,
  translateMetadata: true,
  preserveProperNames: true,
  keepNumbers: true,
  keepDates: true,
  keepUrls: true,
}

export const DEFAULT_OCR_SETTINGS: OcrSettings = {
  enabled: true,
  language: "eng",
  confidence: 60,
}

export const DEFAULT_TRANSLATE_EXPORT_SETTINGS: TranslateExportSettings = {
  format: "pdf",
  includeMetadata: true,
  customFileName: "",
}

// Default = inbuilt Groq (PDF World AI): no visitor API key, zero settings.
export const DEFAULT_TRANSLATE_PROVIDER_CONFIG: AiProviderConfig = {
  provider: "groq",
  apiKey: "",
  model: "openai/gpt-oss-120b",
  temperature: 0.2,
  maxTokens: 4096,
  streaming: true,
}

export const DEFAULT_TRANSLATE_PROCESSING_PROGRESS: TranslateProcessingProgress = {
  status: "idle",
  progress: 0,
  message: "",
  currentStep: "",
}

export const DEFAULT_TRANSLATE_PDF_STATE: TranslatePdfState = {
  files: [],
  selectedFileId: null,
  sourceLanguage: "auto",
  targetLanguage: "es",
  translationMode: "standard",
  translationOptions: DEFAULT_TRANSLATION_OPTIONS,
  ocrSettings: DEFAULT_OCR_SETTINGS,
  exportSettings: DEFAULT_TRANSLATE_EXPORT_SETTINGS,
  providerConfig: DEFAULT_TRANSLATE_PROVIDER_CONFIG,
  currentResult: null,
  history: [],
  progress: DEFAULT_TRANSLATE_PROCESSING_PROGRESS,
  isProcessing: false,
  error: null,
  showSettings: false,
  showExport: false,
}

// --- Constants ---

export const TRANSLATION_LANGUAGE_LABELS: Record<TranslationLanguage, string> = {
  auto: "Auto Detect",
  en: "English", ta: "Tamil", hi: "Hindi", fr: "French",
  de: "German", es: "Spanish", pt: "Portuguese", zh: "Chinese",
  ja: "Japanese", ko: "Korean", ar: "Arabic", ru: "Russian",
  it: "Italian", nl: "Dutch", pl: "Polish", th: "Thai",
  vi: "Vietnamese", id: "Indonesian", tr: "Turkish", uk: "Ukrainian",
  cs: "Czech", sv: "Swedish", da: "Danish", fi: "Finnish",
  no: "Norwegian", el: "Greek", he: "Hebrew", ro: "Romanian",
  hu: "Hungarian", bg: "Bulgarian", hr: "Croatian", sk: "Slovak",
  sl: "Slovenian", lt: "Lithuanian", lv: "Latvian", et: "Estonian",
  fa: "Persian", ms: "Malay", bn: "Bengali", sw: "Swahili",
  tl: "Filipino",
}

export const TRANSLATION_MODE_LABELS: Record<TranslationMode, string> = {
  standard: "Standard",
  "high-quality": "High Quality",
  technical: "Technical",
  business: "Business",
  legal: "Legal",
  medical: "Medical",
  academic: "Academic",
  literal: "Literal",
  "context-aware": "Context Aware",
}

export const TRANSLATION_MODE_DESCRIPTIONS: Record<TranslationMode, string> = {
  standard: "Balanced speed and accuracy for general content",
  "high-quality": "Best quality with detailed context understanding",
  technical: "Optimized for technical and engineering documents",
  business: "Professional business language and terminology",
  legal: "Legal terminology and contract language",
  medical: "Medical and healthcare terminology",
  academic: "Academic and scholarly writing style",
  literal: "Word-for-word translation preserving original structure",
  "context-aware": "AI-powered contextual translation with nuance",
}

export const TRANSLATION_EXPORT_FORMAT_LABELS: Record<TranslateExportFormat, string> = {
  pdf: "PDF Document",
  docx: "Word Document",
  txt: "Plain Text",
  markdown: "Markdown",
  html: "HTML",
}

export const AUTO_DETECT_VALUE = "auto" as const
