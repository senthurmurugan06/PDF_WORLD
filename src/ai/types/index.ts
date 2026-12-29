// ============================================================
// PDFWorld AI Platform - Core Types
// ============================================================

// ============================================================
// AI Provider Types
// ============================================================

export type AIProvider = 
  | 'openai'
  | 'google'
  | 'anthropic'
  | 'azure'
  | 'ollama'
  | 'grok'
  | 'local';

export type ModelTier = 'small' | 'medium' | 'large' | 'xl';

export interface AIModelConfig {
  provider: AIProvider;
  model: string;
  apiKey?: string;
  baseUrl?: string;
  maxTokens: number;
  temperature: number;
  tier: ModelTier;
  capabilities: ModelCapability[];
  costPerInputToken: number;
  costPerOutputToken: number;
}

export type ModelCapability = 
  | 'chat'
  | 'completion'
  | 'embedding'
  | 'vision'
  | 'code'
  | 'translation'
  | 'summarization';

// ============================================================
// Document Types
// ============================================================

export type DocumentFormat = 
  | 'pdf'
  | 'docx'
  | 'pptx'
  | 'xlsx'
  | 'txt'
  | 'markdown'
  | 'html'
  | 'image';

export interface DocumentInput {
  content: Buffer | string;
  format: DocumentFormat;
  filename: string;
  mimeType: string;
  metadata?: DocumentMetadata;
}

export interface DocumentMetadata {
  title?: string;
  author?: string;
  createdAt?: Date;
  updatedAt?: Date;
  pageCount?: number;
  language?: string;
  tags?: string[];
}

export interface ProcessedDocument {
  id: string;
  content: string;
  chunks: DocumentChunk[];
  embeddings: EmbeddingVector[];
  metadata: DocumentMetadata;
  format: DocumentFormat;
  processedAt: Date;
  ocrApplied: boolean;
  language: string;
}

// ============================================================
// Chunking Types
// ============================================================

export type ChunkingStrategy = 
  | 'semantic'
  | 'page'
  | 'heading'
  | 'table'
  | 'sliding_window'
  | 'fixed_size';

export interface ChunkingConfig {
  strategy: ChunkingStrategy;
  chunkSize: number;
  chunkOverlap: number;
  minChunkSize: number;
  maxChunkSize: number;
  respectBoundaries: boolean;
}

export interface DocumentChunk {
  id: string;
  documentId: string;
  content: string;
  index: number;
  startOffset: number;
  endOffset: number;
  metadata: ChunkMetadata;
  embedding?: EmbeddingVector;
}

export interface ChunkMetadata {
  pageNumber?: number;
  section?: string;
  heading?: string;
  isTable: boolean;
  isList: boolean;
  contentType: 'text' | 'table' | 'list' | 'code' | 'image';
}

// ============================================================
// Embedding Types
// ============================================================

export interface EmbeddingVector {
  id: string;
  vector: number[];
  dimension: number;
  model: string;
  provider: AIProvider;
}

export interface EmbeddingRequest {
  texts: string[];
  model?: string;
  provider?: AIProvider;
}

export interface EmbeddingResponse {
  embeddings: EmbeddingVector[];
  tokensUsed: number;
  model: string;
  provider: AIProvider;
}

// ============================================================
// Vector Store Types
// ============================================================

export type VectorStoreProvider = 'chroma' | 'qdrant' | 'pinecone' | 'weaviate' | 'faiss';

export interface VectorStoreConfig {
  provider: VectorStoreProvider;
  url?: string;
  apiKey?: string;
  collection?: string;
  dimension: number;
}

export interface VectorSearchRequest {
  query: string | number[];
  topK: number;
  filter?: Record<string, unknown>;
  includeMetadata?: boolean;
  includeVectors?: boolean;
}

export interface VectorSearchResult {
  id: string;
  score: number;
  content: string;
  metadata: Record<string, unknown>;
  vector?: number[];
}

// ============================================================
// RAG Types
// ============================================================

export interface RAGRequest {
  query: string;
  documentId?: string;
  conversationId?: string;
  topK?: number;
  temperature?: number;
  maxTokens?: number;
  stream?: boolean;
}

export interface RAGResponse {
  answer: string;
  sources: RAGSource[];
  tokensUsed: number;
  model: string;
  latencyMs: number;
  confidence: number;
}

export interface RAGSource {
  chunkId: string;
  documentId: string;
  content: string;
  score: number;
  metadata: Record<string, unknown>;
}

// ============================================================
// AI Feature Types
// ============================================================

export interface SummarizeRequest {
  documentId: string;
  maxLength?: number;
  style?: 'concise' | 'detailed' | 'bullet_points' | 'executive';
  language?: string;
}

export interface SummarizeResponse {
  summary: string;
  keyPoints: string[];
  tokensUsed: number;
  model: string;
}

export interface TranslateRequest {
  text: string;
  targetLanguage: string;
  sourceLanguage?: string;
  preserveFormatting?: boolean;
}

export interface TranslateResponse {
  translatedText: string;
  sourceLanguage: string;
  targetLanguage: string;
  tokensUsed: number;
  model: string;
}

export interface ChatMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: Date;
}

export interface ChatRequest {
  documentId?: string;
  conversationId?: string;
  messages: ChatMessage[];
  temperature?: number;
  maxTokens?: number;
  stream?: boolean;
}

export interface ChatResponse {
  message: ChatMessage;
  sources: RAGSource[];
  tokensUsed: number;
}

export interface MarkdownRequest {
  documentId: string;
  preserveImages?: boolean;
  preserveTables?: boolean;
  preserveLinks?: boolean;
}

export interface MarkdownResponse {
  markdown: string;
  images?: Array<{ url: string; alt: string }>;
  tokensUsed: number;
}

export interface ExtractRequest {
  documentId: string;
  schema?: ExtractionSchema;
  fields?: string[];
}

export interface ExtractionSchema {
  type: 'object';
  properties: Record<string, {
    type: string;
    description?: string;
  }>;
  required?: string[];
}

export interface ExtractResponse {
  data: Record<string, unknown>;
  confidence: number;
  tokensUsed: number;
}

export interface ClassifyRequest {
  documentId: string;
  categories: string[];
  multiClass?: boolean;
}

export interface ClassifyResponse {
  category: string;
  confidence: number;
  scores: Record<string, number>;
}

// ============================================================
// OCR Types
// ============================================================

export interface OCRConfig {
  language: string;
  enhanceContrast: boolean;
  deskew: boolean;
  rotate: boolean;
  minConfidence: number;
}

export interface OCRResult {
  text: string;
  confidence: number;
  words: OCRWord[];
  language: string;
  processingTimeMs: number;
}

export interface OCRWord {
  text: string;
  confidence: number;
  boundingBox: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
}

// ============================================================
// Cache Types
// ============================================================

export interface CacheConfig {
  ttl: number;
  maxSize: number;
  strategy: 'lru' | 'lfu' | 'fifo';
}

export interface CacheEntry<T> {
  key: string;
  value: T;
  createdAt: Date;
  expiresAt: Date;
  hits: number;
}

// ============================================================
// Token Management Types
// ============================================================

export interface TokenUsage {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  cost: number;
  model: string;
  provider: AIProvider;
}

export interface TokenBudget {
  dailyLimit: number;
  monthlyLimit: number;
  perRequestLimit: number;
  currentUsage: TokenUsage;
}

// ============================================================
// Validation Types
// ============================================================

export interface ValidationResult {
  isValid: boolean;
  errors: ValidationError[];
  warnings: string[];
}

export interface ValidationError {
  type: 'hallucination' | 'formatting' | 'language' | 'content';
  message: string;
  severity: 'error' | 'warning';
}

// ============================================================
// Monitoring Types
// ============================================================

export interface AIMetrics {
  requestCount: number;
  errorCount: number;
  averageLatencyMs: number;
  p95LatencyMs: number;
  p99LatencyMs: number;
  totalTokensUsed: number;
  totalCost: number;
  cacheHitRate: number;
  hallucinationRate: number;
}

export interface RequestMetric {
  requestId: string;
  endpoint: string;
  model: string;
  provider: AIProvider;
  latencyMs: number;
  tokensUsed: TokenUsage;
  success: boolean;
  error?: string;
  timestamp: Date;
}

// ============================================================
// Prompt Types
// ============================================================

export interface PromptTemplate {
  id: string;
  name: string;
  description: string;
  template: string;
  variables: string[];
  model?: string;
  temperature?: number;
  maxTokens?: number;
  category: PromptCategory;
}

export type PromptCategory = 
  | 'summarization'
  | 'translation'
  | 'chat'
  | 'markdown'
  | 'extraction'
  | 'classification'
  | 'ocr'
  | 'custom';

// ============================================================
// Gateway Types
// ============================================================

export interface GatewayRequest {
  endpoint: string;
  method: string;
  body: unknown;
  user: string;
  apiKey?: string;
}

export interface GatewayResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  metadata: {
    requestId: string;
    latencyMs: number;
    model: string;
    provider: AIProvider;
    tokensUsed: number;
  };
}

// ============================================================
// Security Types
// ============================================================

export interface SecurityConfig {
  enablePromptInjectionDetection: boolean;
  enableSensitiveDataMasking: boolean;
  enableContentFiltering: boolean;
  maxInputLength: number;
  maxTokensPerRequest: number;
  rateLimitPerMinute: number;
}

export interface SecurityScanResult {
  isSafe: boolean;
  threats: SecurityThreat[];
  maskedContent?: string;
}

export interface SecurityThreat {
  type: 'injection' | 'sensitive_data' | 'malicious_content' | 'policy_violation';
  severity: 'low' | 'medium' | 'high' | 'critical';
  description: string;
}
