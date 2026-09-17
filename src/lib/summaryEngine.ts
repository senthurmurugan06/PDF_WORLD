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

class ClientSummaryEngine implements SummaryEngine {
  private cancelled = false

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

    if (chunks.length <= 1) {
      onProgress?.(50, "Generating summary...")
      if (config.streaming) {
        return this.generateWithStreaming(prompt, config, () => {}, signal)
      }
      return this.callAiProvider(prompt, config, signal)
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

      const summary = await this.callAiProvider(chunkPrompt, config, signal)
      chunkSummaries.push(summary)
    }

    if (this.cancelled || signal?.aborted) {
      throw new Error("Summary generation cancelled")
    }

    onProgress?.(85, "Merging chunk summaries...")
    const mergePrompt = this.buildMergePrompt(chunkSummaries, summaryType, language)
    const finalSummary = await this.callAiProvider(mergePrompt, config, signal)

    onProgress?.(100, "Summary complete")
    return finalSummary
  }

  async generateSmartExtraction(
    _text: string,
    config: AiProviderConfig,
    prompt: string,
    signal?: AbortSignal
  ): Promise<SmartExtraction> {
    const response = await this.callAiProvider(prompt, config, signal)

    try {
      const jsonMatch = response.match(/\{[\s\S]*\}/)
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]) as Record<string, string[]>
        return {
          topics: parsed.topics || [],
          keywords: parsed.keywords || [],
          keyTakeaways: parsed.keyTakeaways || [],
          actionItems: parsed.actionItems || [],
          definitions: parsed.definitions || [],
          people: parsed.people || [],
          organizations: parsed.organizations || [],
          dates: parsed.dates || [],
          locations: parsed.locations || [],
          statistics: parsed.statistics || [],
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

    const response = await this.fetchAiProviderStream(prompt, config, signal)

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

    return fullText
  }

  cancel(): void {
    this.cancelled = true
  }

  dispose(): void {
    this.cancelled = false
  }

  private async callAiProvider(
    prompt: string,
    config: AiProviderConfig,
    signal?: AbortSignal
  ): Promise<string> {
    const response = await fetch(this.getApiUrl(config), {
      method: "POST",
      headers: this.getHeaders(config),
      body: JSON.stringify(this.getRequestBody(prompt, config)),
      signal,
    })

    if (!response.ok) {
      const errorText = await response.text()
      throw new Error(`AI provider error (${response.status}): ${errorText}`)
    }

    const data = await response.json()
    return this.extractResponse(data, config.provider)
  }

  private async fetchAiProviderStream(
    prompt: string,
    config: AiProviderConfig,
    signal?: AbortSignal
  ): Promise<Response> {
    const response = await fetch(this.getApiUrl(config), {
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
      throw new Error(`AI provider error (${response.status}): ${errorText}`)
    }

    return response
  }

  private getApiUrl(config: AiProviderConfig): string {
    switch (config.provider) {
      case "openai":
        return `${config.baseUrl || "https://api.openai.com"}/v1/chat/completions`
      case "gemini":
        return `${config.baseUrl || "https://generativelanguage.googleapis.com"}/v1beta/models/${config.model}:generateContent?key=${config.apiKey}`
      case "claude":
        return `${config.baseUrl || "https://api.anthropic.com"}/v1/messages`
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
        return {
          model: config.model,
          messages: [{ role: "user", content: prompt }],
          temperature: config.temperature,
          max_tokens: config.maxTokens,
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
      case "openai": {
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
      case "openai": {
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
