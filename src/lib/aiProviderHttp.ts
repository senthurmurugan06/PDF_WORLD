// Shared helpers for AI provider HTTP calls (OpenAI/Gemini/Claude/Ollama/Grok/Groq).
// Groq here = website-owner backend proxy: the key lives on the server
// (GROQ_API_KEY), visitors enter no key. Not xAI Grok.
// Error messages are user-readable and never include the API key.

import type { AiProvider } from "@/types/aiSummarizer"

export const GROK_BASE_URL = "https://api.x.ai"
export const GROK_CHAT_COMPLETIONS_URL = `${GROK_BASE_URL}/v1/chat/completions`

/** Providers that need no visitor-entered API key. */
export function isKeylessProvider(provider: string): boolean {
  return provider === "ollama" || provider === "groq"
}

/** Backend AI proxy URL (conversion service origin + /api/ai/chat). */
export function getGroqProxyUrl(baseUrl?: string): string {
  const base = (
    baseUrl ||
    import.meta.env.VITE_CONVERSION_API_URL ||
    import.meta.env.VITE_LIBREOFFICE_SERVER_URL ||
    "http://localhost:8000"
  ).replace(/\/+$/, "")
  return `${base}/api/ai/chat`
}

const PROVIDER_DISPLAY: Record<string, string> = {
  openai: "OpenAI",
  gemini: "Google Gemini",
  claude: "Anthropic Claude",
  ollama: "Ollama",
  grok: "Grok (xAI)",
  groq: "Groq (PDF World AI)",
}

/** Map an HTTP error response to a clear, user-readable message. */
export function formatAiProviderError(
  provider: AiProvider | string,
  status: number,
  body?: string
): string {
  const name = PROVIDER_DISPLAY[provider] || provider
  if (provider === "groq") {
    // Backend proxy errors carry a readable message in the body.
    try {
      const parsed = JSON.parse(body || "") as { errors?: string[] }
      if (parsed.errors?.[0]) return parsed.errors[0]
    } catch { /* fall through */ }
    if (status === 503) return "PDF World AI is not configured on the server yet. Please contact the administrator."
    if (status === 429) return "Too many AI requests. Please wait a minute and try again."
    return `PDF World AI error (${status}). Please try again shortly.`
  }
  // xAI returns 400 (not 401) for an incorrect API key.
  if (status === 401 || (status === 400 && /incorrect api key|invalid api key/i.test(body || ""))) {
    return provider === "grok"
      ? "Grok (xAI) rejected the API key. Check the xAI API key in Settings — create or copy it from console.x.ai."
      : `${name} rejected the API key. Check the API key in Settings.`
  }
  if (status === 403) {
    return `${name} denied access (403). Your API key may not have permission for this model, or the account needs credits/billing enabled.`
  }
  if (status === 429) {
    return `${name} rate limit or credits exhausted (429). Wait a moment and retry, or check your account credits/billing.`
  }
  if (status === 404) {
    return `${name} model not found (404). Pick a different model in Settings.`
  }
  if (status >= 500) {
    return `${name} service error (${status}). Try again in a few minutes.`
  }
  return `${name} API error (${status}). Check the provider, model and API key in Settings.`
}

/** Structured provider error so retry loops can read status/wait. */
export class AiProviderError extends Error {
  status: number
  retryAfterSeconds?: number
  constructor(message: string, status: number, retryAfterSeconds?: number) {
    super(message)
    this.name = "AiProviderError"
    this.status = status
    this.retryAfterSeconds = retryAfterSeconds
  }
}

export function isRateLimitError(error: unknown): error is AiProviderError {
  return error instanceof AiProviderError && error.status === 429
}

/** Parse retry_after from proxy JSON body or Retry-After header. */
export function parseRetryAfterSeconds(body?: string, header?: string | null): number | undefined {
  try {
    const parsed = JSON.parse(body || "") as { retry_after?: unknown }
    if (typeof parsed.retry_after === "number" && parsed.retry_after > 0) return parsed.retry_after
  } catch { /* not JSON */ }
  const fromHeader = header ? Number(header) : NaN
  return Number.isFinite(fromHeader) && fromHeader > 0 ? fromHeader : undefined
}

/** Build the structured error for a non-OK provider response. */
export function aiProviderHttpError(
  provider: AiProvider | string,
  response: Response,
  body: string
): AiProviderError {
  const retryAfter = parseRetryAfterSeconds(body, response.headers?.get?.("Retry-After"))
  let message = formatAiProviderError(provider, response.status, body)
  if (response.status === 429 && retryAfter && !/wait about/i.test(message)) {
    message = `PDF World AI is busy right now (provider rate limit). Please wait about ${Math.ceil(retryAfter)} seconds and try again.`
  }
  return new AiProviderError(message, response.status, retryAfter)
}

function sleepAbortable(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) { reject(new DOMException("Aborted", "AbortError")); return }
    const timer = setTimeout(() => { cleanup(); resolve() }, ms)
    const onAbort = () => { cleanup(); reject(new DOMException("Aborted", "AbortError")) }
    const cleanup = () => { clearTimeout(timer); signal?.removeEventListener("abort", onAbort) }
    signal?.addEventListener("abort", onAbort)
  })
}

/**
 * Pause-and-retry a single AI call on rate limit (429) instead of
 * failing the whole job. Bounded: maxRetries, and waits longer than
 * maxWaitSeconds (e.g. a daily-limit reset) fail immediately with the
 * readable wait message. Backend already retries/falls back first;
 * this is the second line so chunk jobs survive a busy minute.
 */
export async function withRateLimitRetry<T>(
  fn: () => Promise<T>,
  options: {
    maxRetries?: number
    maxWaitSeconds?: number
    signal?: AbortSignal
    onRetry?: (waitSeconds: number, attempt: number) => void
    sleep?: (ms: number, signal?: AbortSignal) => Promise<void>
  } = {}
): Promise<T> {
  const maxRetries = options.maxRetries ?? 2
  const maxWait = options.maxWaitSeconds ?? 65
  const sleep = options.sleep ?? sleepAbortable
  let attempt = 0
  for (;;) {
    try {
      return await fn()
    } catch (error) {
      if (!isRateLimitError(error) || attempt >= maxRetries) throw error
      const wait = error.retryAfterSeconds ?? Math.min(5 * 2 ** attempt, 20)
      if (wait > maxWait) throw error
      attempt++
      options.onRetry?.(Math.ceil(wait), attempt)
      await sleep(wait * 1000, options.signal)
    }
  }
}

/** Map a thrown fetch error (network/CORS/abort) to a readable message. */
export function formatAiNetworkError(
  provider: AiProvider | string,
  error: unknown
): string {
  if (error instanceof Error && error.name === "AbortError") {
    return "Request cancelled."
  }
  if (provider === "groq") {
    return "Could not reach the PDF World AI server. Check that the conversion/AI service is running, then try again."
  }
  const name = PROVIDER_DISPLAY[provider] || provider
  return `Could not reach ${name}. Check your internet connection and try again.`
}

/** Some providers return an error object with HTTP 200 — surface it readably. */
export function throwIfAiErrorPayload(provider: AiProvider | string, data: unknown): void {
  const err = (data as { error?: unknown } | null)?.error
  if (!err) return
  const name = PROVIDER_DISPLAY[provider] || provider
  const detail =
    typeof err === "string"
      ? err
      : typeof (err as { message?: unknown }).message === "string"
        ? (err as { message: string }).message
        : ""
  if (/incorrect api key|invalid api key/i.test(detail)) {
    throw new Error(formatAiProviderError(provider, 401, detail))
  }
  throw new Error(`${name} API error${detail ? `: ${detail}` : ""}. Check the provider, model and API key in Settings.`)
}

/** Empty/reasoning-only model output must be a readable error, never blank success. */
export function requireAiContent(provider: AiProvider | string, text: string | null | undefined): string {
  if (text && text.trim()) return text
  const name = PROVIDER_DISPLAY[provider] || provider
  throw new Error(
    `${name} returned an empty response. Try again, or pick a different model in Settings.`
  )
}

/** Never show a raw TypeError to the user. */
export function formatAiUnknownError(error: unknown, fallback: string): string {
  if (error instanceof Error) {
    if (/cannot read properties|cannot read property|is not a function|undefined/i.test(error.message)) {
      return fallback
    }
    return error.message
  }
  return fallback
}

export function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === "AbortError"
}
