// ============================================================
// Translate PDF - Translation Engine
// Translates text via AI providers (reuses summaryEngine patterns)
// ============================================================

import type {
  AiProviderConfig,
  TranslationLanguage,
  TranslationMode,
  TranslationOptions,
  TranslationChunk,
} from "@/types/translatePdf"
import type { AiProvider } from "@/types/aiSummarizer"
import { TRANSLATION_LANGUAGE_LABELS } from "@/types/translatePdf"
import { throwIfAiErrorPayload, requireAiContent,
  getGroqProxyUrl,
  formatAiNetworkError,
  aiProviderHttpError,
  withRateLimitRetry,
  isAbortError,} from "./aiProviderHttp"

export interface TranslationEngine {
  translateChunks(
    chunks: readonly TranslationChunk[],
    config: AiProviderConfig,
    sourceLanguage: TranslationLanguage,
    targetLanguage: TranslationLanguage,
    mode: TranslationMode,
    options: TranslationOptions,
    onProgress?: (progress: number, message: string) => void,
    signal?: AbortSignal
  ): Promise<readonly TranslationChunk[]>
  cancel(): void
  dispose(): void
}

class ClientTranslationEngine implements TranslationEngine {
  private cancelled = false

  async translateChunks(
    chunks: readonly TranslationChunk[],
    config: AiProviderConfig,
    sourceLanguage: TranslationLanguage,
    targetLanguage: TranslationLanguage,
    mode: TranslationMode,
    options: TranslationOptions,
    onProgress?: (progress: number, message: string) => void,
    signal?: AbortSignal
  ): Promise<readonly TranslationChunk[]> {
    this.cancelled = false
    if (!chunks || chunks.length === 0) {
      throw new Error("No document text found. Please upload and load a PDF with extractable text first.")
    }
    const results: TranslationChunk[] = []
    let firstError: Error | null = null

    const sourceName = sourceLanguage === "auto" ? "auto-detected" : TRANSLATION_LANGUAGE_LABELS[sourceLanguage]
    const targetName = TRANSLATION_LANGUAGE_LABELS[targetLanguage]

    for (let i = 0; i < chunks.length; i++) {
      if (this.cancelled || signal?.aborted) {
        throw new Error("Translation cancelled")
      }

      const chunk = chunks[i]
      onProgress?.(
        (i / chunks.length) * 100,
        `Translating chunk ${i + 1} of ${chunks.length}...`
      )

      const prompt = this.buildTranslationPrompt(
        chunk.originalText,
        sourceName,
        targetName,
        mode,
        options
      )

      try {
        const translatedText = await withRateLimitRetry(
          () => this.callAiProvider(prompt, config, signal),
          {
            signal,
            onRetry: (waitSeconds) =>
              onProgress?.((i / chunks.length) * 100, `AI busy, retrying in ${waitSeconds}s…`),
          }
        )

        if (this.cancelled || signal?.aborted) {
          throw new Error("Translation cancelled")
        }

        results.push({
          ...chunk,
          translatedText,
          status: "completed",
        })
      } catch (err) {
        if (this.cancelled || signal?.aborted) {
          throw new Error("Translation cancelled")
        }
        if (!firstError) firstError = err instanceof Error ? err : new Error("Translation failed")
        results.push({
          ...chunk,
          translatedText: chunk.originalText,
          status: "error",
        })
      }
    }

    if (firstError && results.every((r) => r.status === "error")) throw firstError
    return results
  }

  cancel(): void {
    this.cancelled = true
  }

  dispose(): void {
    this.cancelled = false
  }

  private buildTranslationPrompt(
    text: string,
    sourceLanguage: string,
    targetLanguage: string,
    mode: TranslationMode,
    options: TranslationOptions
  ): string {
    const modeInstructions = this.getModeInstructions(mode)
    const optionInstructions = this.getOptionInstructions(options)

    return `You are a professional document translator. Translate the following text from ${sourceLanguage} to ${targetLanguage}.

IMPORTANT RULES:
1. Translate ONLY the text content. Do NOT add any explanations, notes, or commentary.
2. Preserve the original formatting, line breaks, and structure exactly.
3. Do NOT translate:
   - Proper nouns (names of people, companies, brands)
   - Technical codes, model numbers, serial numbers
   - URLs and email addresses
   ${options.keepNumbers ? "- Numbers and numeric values" : ""}
   ${options.keepDates ? "- Date formats" : ""}
   ${options.keepUrls ? "- URLs and web addresses" : ""}
4. Maintain paragraph breaks and whitespace alignment.
5. Output ONLY the translated text, nothing else.

${modeInstructions}
${optionInstructions}

Text to translate:
---
${text}
---

Translate to ${targetLanguage}:`
  }

  private getModeInstructions(mode: TranslationMode): string {
    switch (mode) {
      case "standard":
        return "Translation mode: Standard - Use natural, fluent language appropriate for general content."
      case "high-quality":
        return "Translation mode: High Quality - Produce the highest quality translation with careful attention to nuance, tone, and cultural context."
      case "technical":
        return "Translation mode: Technical - Use precise technical terminology. Preserve technical terms that are commonly used in English even in the target language."
      case "business":
        return "Translation mode: Business - Use professional business language. Maintain formal tone appropriate for corporate communications."
      case "legal":
        return "Translation mode: Legal - Use precise legal terminology. Maintain the exact legal meaning and implications of the original text."
      case "medical":
        return "Translation mode: Medical - Use accurate medical and healthcare terminology. Follow medical translation best practices."
      case "academic":
        return "Translation mode: Academic - Use scholarly language appropriate for academic publications. Maintain formal academic tone."
      case "literal":
        return "Translation mode: Literal - Translate word-for-word as closely as possible while maintaining basic grammar."
      case "context-aware":
        return "Translation mode: Context Aware - Use AI to understand the full context and produce translations that capture the intended meaning and tone."
      default:
        return "Translation mode: Standard."
    }
  }

  private getOptionInstructions(options: TranslationOptions): string {
    const instructions: string[] = []
    if (options.preserveFormatting) instructions.push("- Preserve all formatting including bold, italic, and spacing.")
    if (options.preserveProperNames) instructions.push("- Do NOT translate proper names of people, organizations, or brands.")
    if (options.keepNumbers) instructions.push("- Keep all numbers and numeric values as-is.")
    if (options.keepDates) instructions.push("- Keep date formats as-is.")
    if (options.keepUrls) instructions.push("- Keep URLs and web addresses as-is.")
    if (instructions.length === 0) return ""
    return "Additional options:\n" + instructions.join("\n")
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
        return `${config.baseUrl || "https://api.openai.com"}/v1/chat/completions`
    }
  }

  private getHeaders(config: AiProviderConfig): Record<string, string> {
    const headers: Record<string, string> = { "Content-Type": "application/json" }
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
      case "ollama":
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
        return {
          model: config.model,
          messages: [{ role: "user", content: prompt }],
          temperature: config.temperature,
          max_tokens: config.maxTokens,
        }
    }
  }

  private extractResponse(data: unknown, provider: AiProvider): string {
    const obj = data as Record<string, unknown>

    switch (provider) {
      case "openai":
      case "groq":
      case "grok": {
        const d = obj as { choices?: { message?: { content?: string } }[] }
        return d.choices?.[0]?.message?.content || ""
      }
      case "gemini": {
        const d = obj as { candidates?: { content?: { parts?: { text?: string }[] } }[] }
        return d.candidates?.[0]?.content?.parts?.[0]?.text || ""
      }
      case "claude": {
        const d = obj as { content?: { text?: string }[] }
        return d.content?.[0]?.text || ""
      }
      case "ollama": {
        const d = obj as { message?: { content?: string } }
        return d.message?.content || ""
      }
      default:
        return ""
    }
  }
}

export function createTranslationEngine(): TranslationEngine {
  return new ClientTranslationEngine()
}
