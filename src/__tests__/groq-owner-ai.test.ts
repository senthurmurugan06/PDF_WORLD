import { describe, it, expect, vi, afterEach } from "vitest"
import {
  formatAiNetworkError,
  formatAiProviderError,
  getGroqProxyUrl,
  isKeylessProvider,
} from "@/lib/aiProviderHttp"
import { DEFAULT_MODELS, PROVIDER_LABELS } from "@/types/aiSummarizer"
import { createSummaryEngine } from "@/lib/summaryEngine"
import { DEFAULT_SUMMARY_OPTIONS } from "@/types/aiSummarizer"
import type { AiProviderConfig, DocumentChunk } from "@/types/aiSummarizer"

afterEach(() => vi.restoreAllMocks())

const groqConfig: AiProviderConfig = {
  provider: "groq",
  apiKey: "",
  model: "openai/gpt-oss-120b",
  temperature: 0.3,
  maxTokens: 2048,
  streaming: false,
}

const chunk: DocumentChunk = {
  id: "c1",
  index: 0,
  pageStart: 1,
  pageEnd: 1,
  text: "PDF World converts documents. ".repeat(20),
  tokenEstimate: 100,
  headings: [],
}

describe("Groq (PDF World AI) owner-backend provider", () => {
  it("is keyless, labelled, and defaults to gpt-oss-120b", () => {
    expect(isKeylessProvider("groq")).toBe(true)
    expect(isKeylessProvider("grok")).toBe(false)
    expect(PROVIDER_LABELS.groq).toBe("Groq (PDF World AI)")
    expect(DEFAULT_MODELS.groq[0].id).toBe("openai/gpt-oss-120b")
    expect(DEFAULT_MODELS.groq.map((m) => m.id)).toContain("openai/gpt-oss-20b")
    expect(getGroqProxyUrl("http://localhost:8000/")).toBe(
      "http://localhost:8000/api/ai/chat"
    )
  })

  it("summary calls backend proxy with NO Authorization header and no key", async () => {
    const fetchMock = vi.fn(async (url: string, init: RequestInit) => {
      expect(url).toContain("/api/ai/chat")
      expect(url).not.toContain("api.groq.com")
      const headers = init.headers as Record<string, string>
      expect(headers.Authorization).toBeUndefined()
      const body = JSON.parse(init.body as string)
      expect(body.model).toBe("openai/gpt-oss-120b")
      return new Response(
        JSON.stringify({
          choices: [{ message: { content: "Owner-AI summary." } }],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    })
    vi.stubGlobal("fetch", fetchMock)
    const engine = createSummaryEngine()
    const out = await engine.generateSummary([chunk], groqConfig, "medium", "medium", "en", DEFAULT_SUMMARY_OPTIONS, "Summarize")
    expect(out).toContain("Owner-AI summary.")
  })

  it("maps not-configured / rate-limit / backend-down readably", () => {
    expect(
      formatAiProviderError(
        "groq",
        503,
        JSON.stringify({
          success: false,
          errorCode: "AI_NOT_CONFIGURED",
          errors: ["PDF World AI is not configured on the server yet."],
        })
      )
    ).toContain("not configured")
    expect(formatAiProviderError("groq", 429, "")).toContain("wait a minute")
    expect(formatAiNetworkError("groq", new TypeError("Failed to fetch"))).toContain(
      "Could not reach the PDF World AI server"
    )
  })
})
