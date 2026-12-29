// ============================================================
// AI Chat with PDF - Domain Types
// ============================================================

import type { AiProviderConfig, DocumentMetadata } from "./aiSummarizer";

// ============================================================
// Chat Types
// ============================================================

export type AiChatStatus =
  | "idle"
  | "loading"
  | "loaded"
  | "ocr-detecting"
  | "ocr-running"
  | "extracting"
  | "chunking"
  | "indexing"
  | "ready"
  | "chatting"
  | "error"
  | "cancelled";

export interface AiChatDocument {
  id: string;
  name: string;
  size: number;
  pageCount: number;
  status: AiChatStatus;
  metadata?: DocumentMetadata;
  chunks: DocumentChunk[];
  searchIndex: SearchIndex;
  createdAt: Date;
}

export interface DocumentChunk {
  id: string;
  text: string;
  pageNumber: number;
  startIndex: number;
  endIndex: number;
  tokens: number;
  heading?: string;
  type: "text" | "table" | "list" | "code" | "heading";
}

export interface SearchIndex {
  chunks: DocumentChunk[];
  tfidf: Map<string, Map<string, number>>;
  documentFrequency: Map<string, number>;
  totalDocuments: number;
}

// ============================================================
// Chat Message Types
// ============================================================

export type MessageRole = "user" | "assistant" | "system";

export interface ChatMessage {
  id: string;
  role: MessageRole;
  content: string;
  timestamp: Date;
  citations: Citation[];
  isStreaming: boolean;
  confidence: number;
  suggestedQuestions?: string[];
}

export interface Citation {
  id: string;
  pageNumber: number;
  textSnippet: string;
  chunkId: string;
  relevanceScore: number;
  startOffset: number;
  endOffset: number;
}

// ============================================================
// Conversation Types
// ============================================================

export interface AiChatConversation {
  id: string;
  title: string;
  documentId: string;
  messages: ChatMessage[];
  createdAt: Date;
  updatedAt: Date;
  isActive: boolean;
}

export interface ChatSuggestion {
  id: string;
  label: string;
  prompt: string;
  icon: string;
  category: "summary" | "analysis" | "extraction" | "custom";
}

// ============================================================
// Settings Types
// ============================================================

export interface AiChatSettings {
  provider: AiProviderConfig;
  chunkSize: number;
  chunkOverlap: number;
  maxContextChunks: number;
  temperature: number;
  maxTokens: number;
  streaming: boolean;
  language: string;
}

// Default = inbuilt Groq (PDF World AI): no visitor API key, zero settings.
export const DEFAULT_CHAT_SETTINGS: AiChatSettings = {
  provider: {
    provider: "groq",
    apiKey: "",
    model: "openai/gpt-oss-120b",
    temperature: 0.7,
    maxTokens: 4096,
    streaming: true,
  },
  chunkSize: 500,
  chunkOverlap: 50,
  maxContextChunks: 5,
  temperature: 0.7,
  maxTokens: 4096,
  streaming: true,
  language: "english",
};

// ============================================================
// Suggested Questions
// ============================================================

export const DEFAULT_SUGGESTIONS: ChatSuggestion[] = [
  { id: "summarize", label: "Summarize Document", prompt: "Please provide a comprehensive summary of this document, highlighting the main points and key takeaways.", icon: "FileText", category: "summary" },
  { id: "key-points", label: "Key Points", prompt: "What are the key points and main arguments in this document?", icon: "List", category: "analysis" },
  { id: "dates", label: "Important Dates", prompt: "What are the important dates mentioned in this document?", icon: "Calendar", category: "extraction" },
  { id: "action-items", label: "Action Items", prompt: "What action items or next steps are mentioned in this document?", icon: "CheckSquare", category: "extraction" },
  { id: "tables", label: "Extract Tables", prompt: "Can you extract and list all the tables and their data from this document?", icon: "Table", category: "extraction" },
  { id: "definitions", label: "Key Definitions", prompt: "What are the key terms and definitions explained in this document?", icon: "BookOpen", category: "analysis" },
  { id: "conclusions", label: "Conclusions", prompt: "What are the main conclusions or findings in this document?", icon: "Target", category: "analysis" },
  { id: "risks", label: "Find Risks", prompt: "What risks, challenges, or concerns are mentioned in this document?", icon: "AlertTriangle", category: "analysis" },
];

// ============================================================
// Engine Interfaces
// ============================================================

export interface IChunkEngine {
  chunkText(text: string, options: ChunkOptions): DocumentChunk[];
  chunkPages(pages: { pageNumber: number; text: string }[], options: ChunkOptions): DocumentChunk[];
}

export interface ChunkOptions {
  chunkSize: number;
  chunkOverlap: number;
  respectHeadings: boolean;
}

export interface IVectorSearchEngine {
  buildIndex(chunks: DocumentChunk[]): SearchIndex;
  search(query: string, index: SearchIndex, topK: number): SearchResult[];
}

export interface SearchResult {
  chunk: DocumentChunk;
  score: number;
}

export interface IConversationEngine {
  createConversation(documentId: string): AiChatConversation;
  addMessage(conversation: AiChatConversation, message: ChatMessage): AiChatConversation;
  getConversationHistory(conversation: AiChatConversation, maxTokens: number): ChatMessage[];
  generateTitle(messages: ChatMessage[]): string;
}

export interface ICitationEngine {
  extractCitations(answer: string, chunks: DocumentChunk[], searchResults: SearchResult[]): Citation[];
  highlightCitations(text: string, citations: Citation[]): string;
}

export interface IEmbeddingEngine {
  generateEmbedding(text: string): Promise<number[]>;
  generateEmbeddings(texts: string[]): Promise<number[][]>;
  cosineSimilarity(a: number[], b: number[]): number;
}

export interface IPdfChatEngine {
  loadPdf(file: File, password?: string): Promise<DocumentMetadata>;
  detectOcrNeeded(file: File): Promise<boolean>;
  runOcr(file: File, onProgress?: (p: { phase: string; current: number; total: number; message: string }) => void): Promise<void>;
  extractAndChunk(file: File, settings: AiChatSettings, onProgress?: (p: { phase: string; current: number; total: number; message: string }) => void): Promise<DocumentChunk[]>;
  searchChunks(query: string, chunks: DocumentChunk[], topK: number): SearchResult[];
  generateAnswer(query: string, context: string, conversationHistory: ChatMessage[], config: AiProviderConfig): AsyncGenerator<string>;
  cancel(): void;
  dispose(): void;
}
