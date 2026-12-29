// Rate-limit resilience: chunk jobs pause-and-retry on 429 instead
// of failing whole. Fetch mocked; no real key, no real waiting.
import { describe, it, expect, vi, afterEach } from "vitest"
import {
  AiProviderError,
  aiProviderHttpError,
  parseRetryAfterSeconds,
  withRateLimitRetry,
} from "@/lib/aiProviderHttp"
import { createSummaryEngine } from "@/lib/summaryEngine"
import { createTranslationEngine } from "@/lib/translationEngine"
import { DEFAULT_PROVIDER_CONFIG } from "@/types/aiSummarizer"
import { DEFAULT_TRANSLATE_PROVIDER_CONFIG } from "@/types/translatePdf"

const okJson = (content: string) =>
  new Response(JSON.stringify({ choices: [{ message: { content } }] }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  })

const rateLimited = (retryAfter: number) =>
  new Response(
    JSON.stringify({
      success: false,
      errorCode: "AI_RATE_LIMITED",
      errors: [`PDF World AI is busy right now (provider rate limit). Please wait about ${retryAfter} seconds and try again.`],
      retry_after: retryAfter,
    }),
    { status: 429, headers: { "Content-Type": "application/json", "Retry-After": String(retryAfter) } }
  )

afterEach(() => vi.unstubAllGlobals())

describe("retry-after parsing + structured error", () => {
  it("parses retry_after from body and header", () => {
    expect(parseRetryAfterSeconds(JSON.stringify({ retry_after: 17 }))).toBe(17)
    expect(parseRetryAfterSeconds("", "9")).toBe(9)
    expect(parseRetryAfterSeconds("not json")).toBeUndefined()
  })

  it("429 error carries wait seconds in message", async () => {
    const res = rateLimited(23)
    const err = aiProviderHttpError("groq", res, await res.text())
    expect(err).toBeInstanceOf(AiProviderError)
    expect(err.status).toBe(429)
    expect(err.retryAfterSeconds).toBe(23)
    expect(err.message).toContain("23 seconds")
  })
})

describe("withRateLimitRetry", () => {
  it("retries 429 then succeeds, reporting wait", async () => {
    let calls = 0
    const waits: number[] = []
    const result = await withRateLimitRetry(
      async () => {
        calls++
        if (calls < 3) throw new AiProviderError("busy", 429, 4)
        return "done"
      },
      { sleep: async () => {}, onRetry: (w) => waits.push(w) }
    )
    expect(result).toBe("done")
    expect(calls).toBe(3)
    expect(waits).toEqual([4, 4])
  })

  it("does not sleep through a daily-limit wait", async () => {
    let calls = 0
    await expect(
      withRateLimitRetry(
        async () => { calls++; throw new AiProviderError("busy", 429, 3600) },
        { sleep: async () => {} }
      )
    ).rejects.toThrow("busy")
    expect(calls).toBe(1)
  })

  it("non-429 errors fail immediately", async () => {
    let calls = 0
    await expect(
      withRateLimitRetry(
        async () => { calls++; throw new Error("boom") },
        { sleep: async () => {} }
      )
    ).rejects.toThrow("boom")
    expect(calls).toBe(1)
  })
})

describe("chunk loops survive a busy minute", () => {
  it("summarizer: chunk 429-then-success completes with progress note", async () => {
    let calls = 0
    vi.stubGlobal("fetch", async () => {
      calls++
      if (calls === 1) return rateLimited(0) // retry_after 0 -> fast path wait fallback capped in test by fake timers? no: wait=retryAfter ?? backoff; 0 is falsy-safe? parse returns undefined for 0
      return okJson(`summary ${calls}`)
    })
    // retry_after 0 parses to undefined -> default backoff 5s; use fake timers
    vi.useFakeTimers()
    try {
      const engine = createSummaryEngine()
      const chunk = (i: number) => ({
        id: `c${i}`, index: i, pageStart: i + 1, pageEnd: i + 1,
        text: `Document text chunk ${i} with enough words to summarize.`,
        tokenEstimate: 10, headings: [],
      })
      const messages: string[] = []
      const promise = engine.generateSummary(
        [chunk(0), chunk(1)],
        { ...DEFAULT_PROVIDER_CONFIG, streaming: false },
        "brief", "medium", "en", {} as never, "prompt",
        (_p, m) => messages.push(m)
      )
      await vi.runAllTimersAsync()
      const result = await promise
      expect(result).toContain("summary")
      expect(messages.some((m) => /AI busy, retrying in \d+s/.test(m))).toBe(true)
    } finally {
      vi.useRealTimers()
    }
  })

  it("translate: chunk 429-then-success completes", async () => {
    let calls = 0
    vi.stubGlobal("fetch", async () => {
      calls++
      if (calls === 1) return rateLimited(1)
      return okJson("மொழிபெயர்ப்பு")
    })
    vi.useFakeTimers()
    try {
      const engine = createTranslationEngine()
      const chunk = {
        id: "c0", index: 0, pageStart: 1, pageEnd: 1,
        originalText: "Hello world, this is a test document.",
        translatedText: "", blocks: [], tokenEstimate: 10, status: "pending" as const,
      }
      const promise = engine.translateChunks(
        [chunk], DEFAULT_TRANSLATE_PROVIDER_CONFIG, "en", "ta", "standard",
        { preserveFormatting: true, preserveProperNames: true, keepNumbers: true, keepDates: true, keepUrls: true },
        () => {}
      )
      await vi.runAllTimersAsync()
      const results = await promise
      expect(results[0].status).toBe("completed")
      expect(results[0].translatedText).toBe("மொழிபெயர்ப்பு")
      expect(calls).toBe(2)
    } finally {
      vi.useRealTimers()
    }
  })

  it("groq requests cap max_tokens at 2048", async () => {
    let body: { max_tokens?: number } = {}
    vi.stubGlobal("fetch", async (_url: string, init: RequestInit) => {
      body = JSON.parse(init.body as string)
      return okJson("summary")
    })
    const engine = createSummaryEngine()
    await engine.generateSummary(
      [{ id: "c0", index: 0, pageStart: 1, pageEnd: 1, text: "Some document text here.", tokenEstimate: 5, headings: [] }],
      { ...DEFAULT_PROVIDER_CONFIG, streaming: false, maxTokens: 4096 },
      "brief", "medium", "en", {} as never, "prompt"
    )
    expect(body.max_tokens).toBe(2048)
  })
})

describe("summarizer TPM pacing (Groq free 8K TPM)", () => {
  it("multi-chunk summary paces instead of bursting into 429", async () => {
    let calls = 0
    vi.stubGlobal("fetch", async () => { calls++; return okJson(`part ${calls}`) })
    vi.useFakeTimers()
    try {
      const engine = createSummaryEngine()
      const chunks = Array.from({ length: 8 }, (_, i) => ({
        id: `c${i}`, index: i, pageStart: i + 1, pageEnd: i + 1,
        text: "word ".repeat(400), // ~2000 chars per chunk
        tokenEstimate: 500, headings: [],
      }))
      const messages: string[] = []
      const promise = engine.generateSummary(
        chunks, { ...DEFAULT_PROVIDER_CONFIG, streaming: false },
        "brief", "medium", "en", {} as never, "prompt",
        (_p, m) => messages.push(m)
      )
      await vi.runAllTimersAsync()
      const result = await promise
      expect(result).toContain("part")
      expect(calls).toBe(9) // 8 chunks + merge synthesis
      expect(messages.some((m) => /Pacing for AI limit/.test(m))).toBe(true)
    } finally {
      vi.useRealTimers()
    }
  })
})
