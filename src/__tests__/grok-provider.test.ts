import { describe, it, expect, vi, afterEach } from "vitest"
import { GrokProvider, LLMProviderFactory } from "@/ai/models/LLMProviders"
import { formatAiProviderError } from "@/lib/aiProviderHttp"
import { DEFAULT_MODELS, PROVIDER_LABELS } from "@/types/aiSummarizer"
import type { AIModelConfig } from "@/ai/types"

const config: AIModelConfig = {
  provider: "grok",
  model: "grok-4.3",
  maxTokens: 4096,
  temperature: 0.3,
  tier: "large",
  capabilities: ["chat", "summarization", "translation"],
  costPerInputToken: 0.00000125,
  costPerOutputToken: 0.0000025,
}

afterEach(() => vi.restoreAllMocks())

describe("Grok (xAI) provider", () => {
  it("is registered in the factory and model catalog with grok-4.3 default", () => {
    const p = LLMProviderFactory.create(config, "test-key")
    expect(p).toBeInstanceOf(GrokProvider)
    expect(PROVIDER_LABELS.grok).toBe("Grok (xAI)")
    expect(DEFAULT_MODELS.grok[0].id).toBe("grok-4.3")
    expect(DEFAULT_MODELS.grok.map((m) => m.id)).toContain("grok-4.7")
  })

  it("generate() posts to api.x.ai chat completions with Bearer key and maps usage", async () => {
    const fetchMock = vi.fn(async (url: string, init: RequestInit) => {
      expect(url).toBe("https://api.x.ai/v1/chat/completions")
      expect((init.headers as Record<string, string>).Authorization).toBe("Bearer test-key")
      const body = JSON.parse(init.body as string)
      expect(body.model).toBe("grok-4.3")
      return new Response(
        JSON.stringify({
          choices: [{ message: { content: "hello" }, finish_reason: "stop" }],
          usage: { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    })
    vi.stubGlobal("fetch", fetchMock)
    const res = await new GrokProvider(config, "test-key").generate("hi")
    expect(res.content).toBe("hello")
    expect(res.tokensUsed).toMatchObject({ promptTokens: 10, completionTokens: 5, totalTokens: 15, provider: "grok" })
  })

  it("generateStream() yields SSE delta chunks and done", async () => {
    const sse =
      'data: {"choices":[{"delta":{"content":"Hel"}}]}\n' +
      'data: {"choices":[{"delta":{"content":"lo"}}]}\n' +
      "data: [DONE]\n"
    vi.stubGlobal("fetch", vi.fn(async () => new Response(sse, { status: 200 })))
    const chunks: string[] = []
    let done = false
    for await (const c of new GrokProvider(config, "k").generateStream("hi")) {
      chunks.push(c.content)
      done = c.done
    }
    expect(chunks.join("")).toBe("Hello")
    expect(done).toBe(true)
  })

  it.each([
    [401, /rejected the API key/],
    [403, /denied access/],
    [429, /rate limit or credits/],
  ])("maps HTTP %s to a clear error", async (status, pattern) => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("err", { status })))
    await expect(new GrokProvider(config, "bad").generate("hi")).rejects.toThrow(pattern)
    expect(formatAiProviderError("grok", status)).toMatch(pattern)
  })

  it("maps xAI 400 incorrect-key body to key error (real API behaviour)", () => {
    expect(formatAiProviderError("grok", 400, '{"error":"Incorrect API key provided."}')).toMatch(/rejected the API key/)
  })

  it("maps network failure to a clear error, never a fake answer", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => { throw new TypeError("fetch failed") }))
    await expect(new GrokProvider(config, "k").generate("hi")).rejects.toThrow(/Could not reach Grok/)
  })

  it("embed() honestly reports unsupported", async () => {
    await expect(new GrokProvider(config, "k").embed(["x"])).rejects.toThrow(/does not provide an embeddings/)
  })
})
