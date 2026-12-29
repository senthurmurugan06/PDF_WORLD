import { describe, it, expect } from "vitest"
import {
  DEFAULT_PROVIDER_CONFIG,
  DEFAULT_AI_SUMMARIZER_STATE,
  DEFAULT_MODELS,
  PROVIDER_LABELS,
} from "@/types/aiSummarizer"
import {
  DEFAULT_TRANSLATE_PROVIDER_CONFIG,
  DEFAULT_TRANSLATE_PDF_STATE,
} from "@/types/translatePdf"
import { DEFAULT_CHAT_SETTINGS } from "@/types/aiChat"
import { isKeylessProvider } from "@/lib/aiProviderHttp"

// Common users must never touch API settings: every AI tool defaults to the
// inbuilt Groq (PDF World AI) backend provider — no visitor key required.
describe("Groq (PDF World AI) is the default provider for all AI tools", () => {
  const defaults = [
    ["AI Summarizer", DEFAULT_PROVIDER_CONFIG],
    ["Translate PDF", DEFAULT_TRANSLATE_PROVIDER_CONFIG],
    ["AI Chat", DEFAULT_CHAT_SETTINGS.provider],
  ] as const

  it.each(defaults)("%s defaults to groq / openai/gpt-oss-120b, keyless", (_tool, cfg) => {
    expect(cfg.provider).toBe("groq")
    expect(cfg.model).toBe("openai/gpt-oss-120b")
    expect(cfg.apiKey).toBe("")
    expect(isKeylessProvider(cfg.provider)).toBe(true)
  })

  it("store initial states carry the groq default", () => {
    expect(DEFAULT_AI_SUMMARIZER_STATE.providerConfig.provider).toBe("groq")
    expect(DEFAULT_TRANSLATE_PDF_STATE.providerConfig.provider).toBe("groq")
  })

  it("default model is the first Groq model and Groq lists first in settings", () => {
    expect(DEFAULT_MODELS.groq[0].id).toBe("openai/gpt-oss-120b")
    expect(Object.keys(PROVIDER_LABELS)[0]).toBe("groq")
    expect(PROVIDER_LABELS.groq).toBe("Groq (PDF World AI)")
  })
})
