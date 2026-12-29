// ============================================================
// AI Summarizer - Summary Engine
// Generates summaries via AI providers with streaming support
// ============================================================

import type {
  AiProviderConfig,
  SummaryType,
  SummaryLength,
  SummaryLanguage,
  SummaryOptions,
  SmartExtraction,
  DocumentChunk,
} from "@/types/aiSummarizer"
import { throwIfAiErrorPayload, requireAiContent,
  getGroqProxyUrl,
  formatAiNetworkError,
  aiProviderHttpError,
  withRateLimitRetry,
  isAbortError,} from "./aiProviderHttp"

export interface SummaryEngine {
  generateSummary(
    chunks: readonly DocumentChunk[],
    config: AiProviderConfig,
    summaryType: SummaryType,
    summaryLength: SummaryLength,
    language: SummaryLanguage,
    options: SummaryOptions,
    prompt: string,
    onProgress?: (progress: number, message: string) => void,
    signal?: AbortSignal
  ): Promise<string>
  generateSmartExtraction(
    text: string,
    config: AiProviderConfig,
    prompt: string,
    signal?: AbortSignal
  ): Promise<SmartExtraction>
  generateWithStreaming(
    prompt: string,
    config: AiProviderConfig,
    onChunk: (chunk: string) => void,
    signal?: AbortSignal
  ): Promise<string>
  cancel(): void
  dispose(): void
}

// Groq free plan: 8,000 tokens/minute per model, shared across all
// AI tools. Pace chunk calls to a conservative 6,000 est. tokens/min
// so a multi-chunk summary completes instead of dying mid-job on 429.
const GROQ_TPM_BUDGET = 6000
const GROQ_OUTPUT_RESERVE = 700

class ClientSummaryEngine implements SummaryEngine {
  private cancelled = false
  private groqWindow: { at: number; tokens: number }[] = []

  private async paceGroq(
    prompt: string,
    config: AiProviderConfig,
    signal?: AbortSignal,
    onProgress?: (progress: number, message: string) => void,
    progress = 50
  ): Promise<void> {
    if (config.provider !== "groq") return
    const estimate = Math.ceil(prompt.length / 4) + GROQ_OUTPUT_RESERVE
    for (;;) {
      const now = Date.now()
      this.groqWindow = this.groqWindow.filter((e) => now - e.at < 60_000)
      const used = this.groqWindow.reduce((sum, e) => sum + e.tokens, 0)
      if (used + estimate <= GROQ_TPM_BUDGET || this.groqWindow.length === 0) {
        this.groqWindow.push({ at: now, tokens: estimate })
        return
      }
      const waitMs = 60_000 - (now - this.groqWindow[0].at) + 250
      onProgress?.(progress, `Pacing for AI limit, next part in ${Math.ceil(waitMs / 1000)}s…`)
      await new Promise<void>((resolve, reject) => {
        const timer = setTimeout(resolve, waitMs)
        signal?.addEventListener("abort", () => {
          clearTimeout(timer)
          reject(new Error("Summary generation cancelled"))
        }, { once: true })
      })
    }
  }

  async generateSummary(
    chunks: readonly DocumentChunk[],
    config: AiProviderConfig,
    summaryType: SummaryType,
    _summaryLength: SummaryLength,
    language: SummaryLanguage,
    _options: SummaryOptions,
    prompt: string,
    onProgress?: (progress: number, message: string) => void,
    signal?: AbortSignal
  ): Promise<string> {
    this.cancelled = false
    this.groqWindow = []

    if (!chunks || chunks.length === 0 || !chunks.some((c) => c?.text?.trim())) {
      throw new Error("No document text found. Please upload and load a PDF with extractable text first.")
    }

    if (chunks.length <= 1) {
      onProgress?.(50, "Generating summary...")
      if (config.streaming) {
        return this.generateWithStreaming(prompt, config, () => {}, signal)
      }
      return this.callWithRateLimitRetry(prompt, config, signal, onProgress, 50)
    }

    onProgress?.(10, `Processing ${chunks.length} chunks...`)
    const chunkSummaries: string[] = []

    for (let i = 0; i < chunks.length; i++) {
      if (this.cancelled || signal?.aborted) {
        throw new Error("Summary generation cancelled")
      }

      const chunkPrompt = this.buildChunkPrompt(chunks[i], i, chunks.length, summaryType, language)
      onProgress?.(
        10 + (i / chunks.length) * 70,
        `Summarizing chunk ${i + 1} of ${chunks.length}...`
      )

      const summary = await this.callWithRateLimitRetry(chunkPrompt, config, signal, onProgress, 10 + (i / chunks.length) * 70, 1024)
      chunkSummaries.push(summary)
    }

    if (this.cancelled || signal?.aborted) {
      throw new Error("Summary generation cancelled")
    }

    onProgress?.(85, "Merging chunk summaries...")
    const mergePrompt = this.buildMergePrompt(chunkSummaries, summaryType, language)
    const finalSummary = await this.callWithRateLimitRetry(mergePrompt, config, signal, onProgress, 85)

    onProgress?.(100, "Summary complete")
    return finalSummary
  }

  async generateSmartExtraction(
    _text: string,
    config: AiProviderConfig,
    prompt: string,
    signal?: AbortSignal
  ): Promise<SmartExtraction> {
    await this.paceGroq(prompt, config, signal)
    const response = await withRateLimitRetry(
      () => this.callAiProvider(prompt, { ...config, maxTokens: Math.min(config.maxTokens, 1024) }, signal),
      { signal }
    )

    try {
      const jsonMatch = response.match(/\{[\s\S]*\}/)
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]) as Record<string, unknown>
        const arr = (v: unknown): string[] => Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []
        return {
          topics: arr(parsed.topics),
          keywords: arr(parsed.keywords),
          keyTakeaways: arr(parsed.keyTakeaways),
          actionItems: arr(parsed.actionItems),
          definitions: arr(parsed.definitions),
          people: arr(parsed.people),
          organizations: arr(parsed.organizations),
          dates: arr(parsed.dates),
          locations: arr(parsed.locations),
          statistics: arr(parsed.statistics),
        }
      }
    } catch {
      // Fall back to empty extraction
    }

    return {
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

  async generateWithStreaming(
    prompt: string,
    config: AiProviderConfig,
    onChunk: (chunk: string) => void,
    signal?: AbortSignal
  ): Promise<string> {
    this.cancelled = false
    let fullText = ""

    const response = await withRateLimitRetry(() => this.fetchAiProviderStream(prompt, config, signal), { signal })

    if (response.body) {
      const reader = response.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ""

      try {
        while (true) {
          if (this.cancelled || signal?.aborted) {
            throw new Error("Stream cancelled")
          }

          const { done, value } = await reader.read()
          if (done) break

          buffer += decoder.decode(value, { stream: true })
          const lines = buffer.split("\n")
          buffer = lines.pop() || ""

          for (const line of lines) {
            if (line.startsWith("data: ")) {
              const data = line.slice(6)
              if (data === "[DONE]") continue

              try {
                const parsed = JSON.parse(data)
                const content = this.extractStreamChunk(parsed, config.provider)
                if (content) {
                  fullText += content
                  onChunk(content)
                }
              } catch {
                // Skip malformed chunks
              }
            }
          }
        }
      } finally {
        reader.releaseLock()
      }
    }

    return requireAiContent(config.provider, fullText)
  }

  cancel(): void {
    this.cancelled = true
  }

  dispose(): void {
    this.cancelled = false
  }

  private async callWithRateLimitRetry(
    prompt: string,
    config: AiProviderConfig,
    signal?: AbortSignal,
    onProgress?: (progress: number, message: string) => void,
    progress = 50,
    maxTokensCap?: number
  ): Promise<string> {
    await this.paceGroq(prompt, config, signal, onProgress, progress)
    const effective = maxTokensCap
      ? { ...config, maxTokens: Math.min(config.maxTokens, maxTokensCap) }
      : config
    return withRateLimitRetry(() => this.callAiProvider(prompt, effective, signal), {
      signal,
      onRetry: (waitSeconds) =>
        onProgress?.(progress, `AI busy, retrying in ${waitSeconds}s…`),
    })
  }

  private async callAiProvider(
    prompt: string,
    config: AiProviderConfig,
    signal?: AbortSignal
  ): Promise<string> {
    const response = await this.fetchOrReadable(config, {
      method: "POST",
      headers: this.getHeaders(config),
      body: JSON.stringify(this.getRequestBody(prompt, config)),
      signal,
    })

    if (!response.ok) {
      const errorText = await response.text()
      throw aiProviderHttpError(config.provider, response, errorText)
    }

    const data = await response.json()
    throwIfAiErrorPayload(config.provider, data)
    return requireAiContent(config.provider, this.extractResponse(data, config.provider))
  }

  private async fetchAiProviderStream(
    prompt: string,
    config: AiProviderConfig,
    signal?: AbortSignal
  ): Promise<Response> {
    const response = await this.fetchOrReadable(config, {
      method: "POST",
      headers: this.getHeaders(config),
      body: JSON.stringify({
        ...this.getRequestBody(prompt, config),
        stream: true,
      }),
      signal,
    })

    if (!response.ok) {
      const errorText = await response.text()
      throw aiProviderHttpError(config.provider, response, errorText)
    }

    return response
  }

  private async fetchOrReadable(config: AiProviderConfig, init: RequestInit): Promise<Response> {
    try {
      return await fetch(this.getApiUrl(config), init)
    } catch (e) {
      if (isAbortError(e)) throw e
      throw new Error(formatAiNetworkError(config.provider, e))
    }
  }

  private getApiUrl(config: AiProviderConfig): string {
    switch (config.provider) {
      case "openai":
        return `${config.baseUrl || "https://api.openai.com"}/v1/chat/completions`
      case "gemini":
        return `${config.baseUrl || "https://generativelanguage.googleapis.com"}/v1beta/models/${config.model}:generateContent?key=${config.apiKey}`
      case "claude":
        return `${config.baseUrl || "https://api.anthropic.com"}/v1/messages`
      case "grok":
        return `${config.baseUrl || "https://api.x.ai"}/v1/chat/completions`
      case "groq":
        return getGroqProxyUrl(config.baseUrl)
      case "ollama":
        return `${config.baseUrl || "http://localhost:11434"}/api/chat`
      default:
        throw new Error(`Unsupported provider: ${config.provider}`)
    }
  }

  private getHeaders(config: AiProviderConfig): Record<string, string> {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    }

    switch (config.provider) {
      case "openai":
      case "grok":
        headers["Authorization"] = `Bearer ${config.apiKey}`
        break
      case "claude":
        headers["x-api-key"] = config.apiKey
        headers["anthropic-version"] = "2023-06-01"
        break
      case "gemini":
        // API key is in URL
        break
      case "ollama":
        // No auth needed
        break
    }

    return headers
  }

  private getRequestBody(
    prompt: string,
    config: AiProviderConfig
  ): Record<string, unknown> {
    switch (config.provider) {
      case "openai":
      case "groq":
      case "grok":
        return {
          model: config.model,
          messages: [{ role: "user", content: prompt }],
          temperature: config.temperature,
          // Groq free plan is 8K tokens/minute: a 4096 output cap can
          // consume half the minute before input is counted.
          max_tokens: config.provider === "groq" ? Math.min(config.maxTokens, 2048) : config.maxTokens,
        }
      case "gemini":
        return {
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: config.temperature,
            maxOutputTokens: config.maxTokens,
          },
        }
      case "claude":
        return {
          model: config.model,
          max_tokens: config.maxTokens,
          temperature: config.temperature,
          messages: [{ role: "user", content: prompt }],
        }
      case "ollama":
        return {
          model: config.model,
          messages: [{ role: "user", content: prompt }],
          options: {
            temperature: config.temperature,
            num_predict: config.maxTokens,
          },
        }
      default:
        throw new Error(`Unsupported provider: ${config.provider}`)
    }
  }

  private extractResponse(data: unknown, provider: string): string {
    const obj = data as Record<string, unknown>

    switch (provider) {
      case "openai":
      case "groq":
      case "grok": {
        const choices = obj.choices as { message?: { content?: string } }[]
        return choices?.[0]?.message?.content || ""
      }
      case "gemini": {
        const candidates = obj.candidates as { content?: { parts?: { text?: string }[] } }[]
        return candidates?.[0]?.content?.parts?.[0]?.text || ""
      }
      case "claude": {
        const content = obj.content as { type?: string; text?: string }[]
        return content?.[0]?.text || ""
      }
      case "ollama": {
        const message = obj.message as { content?: string }
        return message?.content || ""
      }
      default:
        return ""
    }
  }

  private extractStreamChunk(data: unknown, provider: string): string | null {
    switch (provider) {
      case "openai":
      case "groq":
      case "grok": {
        const choices = data as { choices?: { delta?: { content?: string } }[] }
        return choices.choices?.[0]?.delta?.content || null
      }
      case "gemini": {
        const candidates = data as { candidates?: { content?: { parts?: { text?: string }[] } }[] }
        return candidates.candidates?.[0]?.content?.parts?.[0]?.text || null
      }
      case "claude": {
        const obj = data as Record<string, unknown>
        if (obj.type === "content_block_delta") {
          const delta = data as { delta?: { text?: string } }
          return delta.delta?.text || null
        }
        return null
      }
      case "ollama": {
        const message = data as { message?: { content?: string } }
        return message.message?.content || null
      }
      default:
        return null
    }
  }

  private buildChunkPrompt(
    chunk: DocumentChunk,
    index: number,
    total: number,
    summaryType: SummaryType,
    language: SummaryLanguage
  ): string {
    return [
      `Summarize chunk ${index + 1} of ${total} from a larger document.`,
      `Summary type: ${summaryType}`,
      `Language: ${language}`,
      "",
      chunk.text,
    ].join("\n")
  }

  private buildMergePrompt(
    summaries: readonly string[],
    summaryType: SummaryType,
    language: SummaryLanguage
  ): string {
    return [
      "Combine these chunk summaries into a single, cohesive summary.",
      `Summary type: ${summaryType}`,
      `Language: ${language}`,
      "",
      ...summaries.map((s, i) => `--- Chunk ${i + 1} ---\n${s}`),
    ].join("\n")
  }
}

export function createSummaryEngine(): SummaryEngine {
  return new ClientSummaryEngine()
}
