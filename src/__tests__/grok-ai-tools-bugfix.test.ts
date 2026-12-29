import { describe, it, expect, vi, afterEach } from "vitest"
vi.mock("@/lib/documentParser", () => ({ createDocumentParser: () => ({}) }))
vi.mock("@/lib/pdfMarkdownOcrEngine", () => ({ createPdfMarkdownOcrEngine: () => ({}) }))
import { createChunkEngine } from "@/lib/chunkEngine"
import { createSummaryEngine } from "@/lib/summaryEngine"
import { createTranslationEngine } from "@/lib/translationEngine"
import { createPdfChatEngine } from "@/lib/aiChatPdfEngine"
import type { AiProviderConfig, ExtractedPage } from "@/types/aiSummarizer"

const grokConfig = {
  provider: "grok",
  model: "grok-4.3",
  apiKey: "test-key",
  temperature: 0.3,
  maxTokens: 1024,
  streaming: false,
} as unknown as AiProviderConfig

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  })

afterEach(() => vi.restoreAllMocks())

describe("AI tools undefined-length bug", () => {
  it("chunkEngine tolerates pages without headings (pdfAIEngine mapping shape)", () => {
    const pages = [
      { pageNumber: 1, text: "Hello world document text." },
    ] as unknown as ExtractedPage[]
    const chunks = createChunkEngine().chunkPages(pages)
    expect(chunks).toHaveLength(1)
    expect(chunks[0].text).toContain("Hello world")
  })

  it("summary: Grok reasoning success shape returns content", async () => {
    vi.stubGlobal("fetch", vi.fn(async () =>
      jsonResponse({
        id: "chatcmpl-1",
        choices: [{ message: { role: "assistant", content: "A summary.", reasoning_content: "thinking" }, finish_reason: "stop" }],
        usage: { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 },
      })
    ))
    const out = await createSummaryEngine().generateSummary(
      [{ id: "c1", index: 0, pageStart: 1, pageEnd: 1, text: "doc", tokenEstimate: 1, headings: [] }],
      grokConfig, "short", "short", "en", {} as never, "prompt"
    )
    expect(out).toBe("A summary.")
  })

  it("summary: empty/reasoning-only content gives readable error, not TypeError/empty", async () => {
    vi.stubGlobal("fetch", vi.fn(async () =>
      jsonResponse({ choices: [{ message: { content: "", reasoning_content: "only thinking" }, finish_reason: "length" }] })
    ))
    await expect(
      createSummaryEngine().generateSummary(
        [{ id: "c1", index: 0, pageStart: 1, pageEnd: 1, text: "doc", tokenEstimate: 1, headings: [] }],
        grokConfig, "short", "short", "en", {} as never, "prompt"
      )
    ).rejects.toThrow(/empty response/i)
  })

  it("summary: error JSON with HTTP 200 gives readable error", async () => {
    vi.stubGlobal("fetch", vi.fn(async () =>
      jsonResponse({ error: { message: "model overloaded", code: "overloaded" } })
    ))
    await expect(
      createSummaryEngine().generateSummary(
        [{ id: "c1", index: 0, pageStart: 1, pageEnd: 1, text: "doc", tokenEstimate: 1, headings: [] }],
        grokConfig, "short", "short", "en", {} as never, "prompt"
      )
    ).rejects.toThrow(/Grok.*empty|Grok.*error/i)
  })

  it("summary: undefined chunks gives readable error", async () => {
    await expect(
      createSummaryEngine().generateSummary(
        undefined as never, grokConfig, "short", "short", "en", {} as never, "prompt"
      )
    ).rejects.toThrow(/no document text|upload/i)
  })

  it("summary streaming: SSE reasoning deltas then content", async () => {
    const sse =
      'data: {"choices":[{"delta":{"reasoning_content":"think"}}]}\n' +
      'data: {"choices":[{"delta":{"content":"Sum"}}]}\n' +
      'data: {"choices":[{"delta":{"content":"mary"}}]}\n' +
      "data: [DONE]\n"
    vi.stubGlobal("fetch", vi.fn(async () => new Response(sse, { status: 200 })))
    const out = await createSummaryEngine().generateWithStreaming("p", grokConfig, () => {})
    expect(out).toBe("Summary")
  })

  it("translate: Grok success; all-chunk failure surfaces readable error", async () => {
    const chunk = {
      id: "t1", index: 0, pageStart: 1, pageEnd: 1,
      originalText: "Hello", translatedText: "", status: "pending", tokenEstimate: 1,
    } as never
    vi.stubGlobal("fetch", vi.fn(async () =>
      jsonResponse({ choices: [{ message: { content: "Bonjour" } }] })
    ))
    const ok = await createTranslationEngine().translateChunks(
      [chunk], grokConfig, "en", "fr", "standard", {} as never
    )
    expect(ok[0].translatedText).toBe("Bonjour")

    vi.stubGlobal("fetch", vi.fn(async () =>
      jsonResponse({ error: { message: "bad" } }, 400)
    ))
    await expect(
      createTranslationEngine().translateChunks(
        [chunk], grokConfig, "en", "fr", "standard", {} as never
      )
    ).rejects.toThrow(/Grok|API error/i)
  })

  it("chat: Grok streaming success and empty stream readable error", async () => {
    const sse = 'data: {"choices":[{"delta":{"content":"Answer"}}]}\ndata: [DONE]\n'
    vi.stubGlobal("fetch", vi.fn(async () => new Response(sse, { status: 200 })))
    let out = ""
    for await (const c of createPdfChatEngine().generateAnswer("q", "ctx", [], { ...grokConfig, streaming: true } as never)) out += c
    expect(out).toBe("Answer")

    vi.stubGlobal("fetch", vi.fn(async () => new Response("data: [DONE]\n", { status: 200 })))
    await expect(async () => {
      for await (const _c of createPdfChatEngine().generateAnswer("q", "ctx", [], { ...grokConfig, streaming: true } as never)) { /* drain */ }
    }).rejects.toThrow(/empty response/i)
  })
})
