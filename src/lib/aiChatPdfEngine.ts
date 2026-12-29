// ============================================================
// AI Chat - PDF Chat Engine (Orchestrator)
// ============================================================

import { createDocumentParser } from "./documentParser";
import { createChunkEngine } from "./aiChatChunkEngine";
import { createVectorSearchEngine } from "./aiChatSearchEngine";
import { createPdfMarkdownOcrEngine } from "./pdfMarkdownOcrEngine";
import type {
  IPdfChatEngine,
  DocumentChunk,
  ChatMessage,
  AiChatSettings,
} from "@/types/aiChat";
import type { AiProviderConfig } from "@/types/aiSummarizer";
import { throwIfAiErrorPayload, requireAiContent, getGroqProxyUrl, isKeylessProvider, formatAiNetworkError, aiProviderHttpError, withRateLimitRetry, isAbortError } from "./aiProviderHttp";

export function createPdfChatEngine(): IPdfChatEngine {
  const parser = createDocumentParser();
  const chunkEngine = createChunkEngine();
  const searchEngine = createVectorSearchEngine();
  const ocrEngine = createPdfMarkdownOcrEngine();

  let abortController: AbortController | null = null;

  const loadPdf = async (file: File, _password?: string) => {
    const meta = await parser.extractMetadata(file);
    return meta as unknown as import("@/types/aiSummarizer").DocumentMetadata;
  };

  const detectOcrNeeded = async (file: File): Promise<boolean> => {
    return parser.detectOcrNeeded(file);
  };

  const runOcr = async (
    file: File,
    onProgress?: (p: { phase: string; current: number; total: number; message: string }) => void
  ): Promise<void> => {
    const scannedPages = await ocrEngine.detectScannedPages(file);
    if (scannedPages.length > 0) {
      await ocrEngine.runOcrOnPages(
        file,
        scannedPages,
        "eng",
        (p) => onProgress?.(p)
      );
    }
  };

  const extractAndChunk = async (
    file: File,
    settings: AiChatSettings,
    onProgress?: (p: { phase: string; current: number; total: number; message: string }) => void
  ): Promise<DocumentChunk[]> => {
    abortController = new AbortController();

    onProgress?.({
      phase: "extracting",
      current: 0,
      total: 100,
      message: "Extracting text from PDF...",
    });

    // Extract pages
    const pages = await parser.extractPages(file, (p) => {
      onProgress?.({
        phase: "extracting",
        current: Math.round((p.current / p.total) * 50),
        total: 100,
        message: p.message,
      });
    });

    // Run OCR on scanned pages if needed
    const scannedPages = pages.filter((p) => !p.hasText).map((p) => p.pageIndex);
    if (scannedPages.length > 0 && settings.provider.apiKey) {
      onProgress?.({
        phase: "ocr",
        current: 50,
        total: 100,
        message: `Running OCR on ${scannedPages.length} pages...`,
      });

      const ocrResults = await ocrEngine.runOcrOnPages(
        file,
        scannedPages,
        "eng"
      );

      for (const [pageIndex, ocrItems] of ocrResults) {
        if (pageIndex < pages.length && ocrItems.length > 0) {
          pages[pageIndex].textItems = ocrItems;
          pages[pageIndex].hasText = true;
        }
      }
    }

    onProgress?.({
      phase: "chunking",
      current: 70,
      total: 100,
      message: "Chunking document...",
    });

    // Convert pages to text for chunking
    const pageTexts = pages.map((p) => ({
      pageNumber: p.pageIndex + 1,
      text: p.textItems.map((t) => t.text).join(" "),
    }));

    // Chunk the document
    const chunks = chunkEngine.chunkPages(pageTexts, {
      chunkSize: settings.chunkSize,
      chunkOverlap: settings.chunkOverlap,
      respectHeadings: true,
    });

    onProgress?.({
      phase: "indexing",
      current: 90,
      total: 100,
      message: "Building search index...",
    });

    onProgress?.({
      phase: "completed",
      current: 100,
      total: 100,
      message: "Document ready for chat",
    });

    return chunks;
  };

  const searchChunks = (
    query: string,
    chunks: DocumentChunk[],
    topK: number
  ) => {
    const index = searchEngine.buildIndex(chunks);
    return searchEngine.search(query, index, topK);
  };

  const generateAnswer = async function* (
    query: string,
    context: string,
    conversationHistory: ChatMessage[],
    config: AiProviderConfig
  ): AsyncGenerator<string> {
    if (!config.apiKey && !isKeylessProvider(config.provider)) {
      throw new Error(
        "Please configure your AI provider API key in Settings before asking questions."
      );
    }
    const systemPrompt = buildSystemPrompt();
    const userPrompt = buildUserPrompt(query, context, conversationHistory);

    // Use the same provider pattern as summaryEngine
    const apiUrl = getApiUrl(config);
    const headers = getHeaders(config);
    const body = getRequestBody(config, systemPrompt, userPrompt, true);

    // Single pause-and-retry on rate limit, before streaming starts.
    const response: Response = await withRateLimitRetry(async () => {
      let res: Response;
      try {
        res = await fetch(apiUrl, {
          method: "POST",
          headers,
          body: JSON.stringify(body),
          signal: abortController?.signal,
        });
      } catch (e) {
        if (isAbortError(e)) throw e;
        throw new Error(formatAiNetworkError(config.provider, e));
      }
      if (!res.ok) {
        const error = await res.text();
        throw aiProviderHttpError(config.provider, res, error);
      }
      return res;
    }, { maxRetries: 1, signal: abortController?.signal });

    if (config.streaming !== false) {
      let streamed = "";
      const reader = response.body?.getReader();
      const decoder = new TextDecoder();

      if (reader) {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          const chunk = decoder.decode(value, { stream: true });
          const lines = chunk.split("\n");

          for (const line of lines) {
            if (line.startsWith("data: ")) {
              const data = line.slice(6);
              if (data === "[DONE]") { requireAiContent(config.provider, streamed); return; }

              try {
                const parsed = JSON.parse(data);
                throwIfAiErrorPayload(config.provider, parsed);
                const text = extractStreamChunk(config, parsed);
                if (text) { streamed += text; yield text; }
              } catch {
                // Skip invalid JSON
              }
            }
          }
        }
      }
      requireAiContent(config.provider, streamed);
    } else {
      const data = await response.json();
      throwIfAiErrorPayload(config.provider, data);
      yield requireAiContent(config.provider, extractResponse(config, data));
    }
  };

  const cancel = () => {
    abortController?.abort();
    abortController = null;
  };

  const dispose = () => {
    cancel();
  };

  return {
    loadPdf,
    detectOcrNeeded,
    runOcr,
    extractAndChunk,
    searchChunks,
    generateAnswer,
    cancel,
    dispose,
  };
}

// ============================================================
// AI Provider Helpers
// ============================================================

function getApiUrl(config: AiProviderConfig): string {
  switch (config.provider) {
    case "openai":
      return "https://api.openai.com/v1/chat/completions";
    case "gemini":
      return `https://generativelanguage.googleapis.com/v1beta/models/${config.model}:generateContent?key=${config.apiKey}`;
    case "claude":
      return "https://api.anthropic.com/v1/messages";
    case "grok":
      return `${config.baseUrl || "https://api.x.ai"}/v1/chat/completions`;
    case "groq":
      return getGroqProxyUrl(config.baseUrl);
    case "ollama":
      return `${config.baseUrl || "http://localhost:11434"}/api/chat`;
    default:
      return "https://api.openai.com/v1/chat/completions";
  }
}

function getHeaders(config: AiProviderConfig): Record<string, string> {
  switch (config.provider) {
    case "openai":
    case "grok":
      return {
        "Content-Type": "application/json",
        Authorization: `Bearer ${config.apiKey}`,
      };
    case "groq":
    case "gemini":
      return { "Content-Type": "application/json" };
    case "claude":
      return {
        "Content-Type": "application/json",
        "x-api-key": config.apiKey,
        "anthropic-version": "2023-06-01",
      };
    case "ollama":
      return { "Content-Type": "application/json" };
    default:
      return { "Content-Type": "application/json" };
  }
}

function getRequestBody(
  config: AiProviderConfig,
  systemPrompt: string,
  userPrompt: string,
  stream: boolean
): Record<string, unknown> {
  switch (config.provider) {
    case "openai":
    case "groq":
    case "grok":
      return {
        model: config.model,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        temperature: config.temperature || 0.7,
        max_tokens: config.provider === "groq" ? Math.min(config.maxTokens || 4096, 2048) : config.maxTokens || 4096,
        stream,
      };
    case "gemini":
      return {
        contents: [{ parts: [{ text: `${systemPrompt}\n\n${userPrompt}` }] }],
        generationConfig: {
          temperature: config.temperature || 0.7,
          maxOutputTokens: config.maxTokens || 4096,
        },
      };
    case "claude":
      return {
        model: config.model,
        max_tokens: config.maxTokens || 4096,
        system: systemPrompt,
        messages: [{ role: "user", content: userPrompt }],
        temperature: config.temperature || 0.7,
        stream,
      };
    case "ollama":
      return {
        model: config.model,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        stream,
      };
    default:
      return {};
  }
}

function extractResponse(config: AiProviderConfig, data: unknown): string {
  const d = data as Record<string, unknown>;
  switch (config.provider) {
    case "openai":
    case "groq":
    case "grok":
      return (d.choices as Array<{ message: { content: string } }>)?.[0]?.message?.content || "";
    case "gemini":
      return (d.candidates as Array<{ content: { parts: Array<{ text: string }> } }>)?.[0]?.content?.parts?.[0]?.text || "";
    case "claude":
      return (d.content as Array<{ text: string }>)?.[0]?.text || "";
    case "ollama":
      return (d.message as { content: string })?.content || "";
    default:
      return "";
  }
}

function extractStreamChunk(config: AiProviderConfig, data: unknown): string {
  const d = data as Record<string, unknown>;
  switch (config.provider) {
    case "openai":
    case "groq":
    case "grok":
      return (d.choices as Array<{ delta: { content: string } }>)?.[0]?.delta?.content || "";
    case "gemini":
      return (d.candidates as Array<{ content: { parts: Array<{ text: string }> } }>)?.[0]?.content?.parts?.[0]?.text || "";
    case "claude":
      if (d.type === "content_block_delta") {
        return (d.delta as { text?: string })?.text || "";
      }
      return "";
    case "ollama":
      return (d.message as { content: string })?.content || "";
    default:
      return "";
  }
}

function buildSystemPrompt(): string {
  return `You are a helpful AI assistant that answers questions about PDF documents.
You have access to relevant excerpts from the document.
Always base your answers on the provided context.
If the context doesn't contain enough information, say so clearly.
Cite page numbers when referencing specific information.
Be concise but thorough. Use markdown formatting for clarity.`;
}

function buildUserPrompt(
  query: string,
  context: string,
  history: ChatMessage[]
): string {
  const historyText = history
    .map((m) => `${m.role === "user" ? "User" : "Assistant"}: ${m.content}`)
    .join("\n");

  return `Context from document:
${context}

${historyText ? `Conversation history:\n${historyText}\n\n` : ""}Question: ${query}

Please answer the question based on the document context above.`;
}
