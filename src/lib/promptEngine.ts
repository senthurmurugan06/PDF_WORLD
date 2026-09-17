// ============================================================
// AI Summarizer - Prompt Engine
// Constructs prompts for AI providers
// ============================================================

import type {
  SummaryType,
  SummaryLength,
  SummaryLanguage,
  SummaryOptions,
} from "@/types/aiSummarizer"

export interface PromptEngine {
  buildSummaryPrompt(
    text: string,
    summaryType: SummaryType,
    summaryLength: SummaryLength,
    language: SummaryLanguage,
    options: SummaryOptions,
    metadata?: { title?: string | null; author?: string | null }
  ): string
  buildChunkPrompt(
    text: string,
    summaryType: SummaryType,
    chunkIndex: number,
    totalChunks: number,
    language: SummaryLanguage
  ): string
  buildMergePrompt(
    chunkSummaries: readonly string[],
    summaryType: SummaryType,
    language: SummaryLanguage
  ): string
  buildSmartExtractionPrompt(
    text: string,
    language: SummaryLanguage
  ): string
  dispose(): void
}

const LANGUAGE_INSTRUCTIONS: Record<string, string> = {
  en: "Generate the summary in English.",
  ta: "Generate the summary in Tamil (தமிழ்).",
  hi: "Generate the summary in Hindi (हिन्दी).",
  fr: "Generate the summary in French (Français).",
  de: "Generate the summary in German (Deutsch).",
  es: "Generate the summary in Spanish (Español).",
  ja: "Generate the summary in Japanese (日本語).",
  zh: "Generate the summary in Chinese (中文).",
}

const SUMMARY_TYPE_INSTRUCTIONS: Record<string, string> = {
  short: "Provide a brief, concise summary covering the main points.",
  medium: "Provide a well-balanced summary covering key points and important details.",
  detailed: "Provide a comprehensive summary covering all major points, supporting details, and nuances.",
  bullet: "Present the summary as organized bullet points grouped by topic.",
  executive: "Write an executive summary suitable for business decision-makers. Focus on key findings, conclusions, and recommendations.",
  academic: "Write an academic summary with formal language, citing key arguments, methodologies, and conclusions.",
  business: "Write a business-focused summary highlighting market insights, financial data, and strategic implications.",
  research: "Write a research-oriented summary focusing on hypotheses, methodology, findings, and implications.",
  technical: "Write a technical summary focusing on specifications, implementation details, and technical achievements.",
  "chapter-wise": "Organize the summary by chapters or major sections, summarizing each separately.",
  "section-wise": "Organize the summary by sections, providing a brief summary for each identifiable section.",
}

const SUMMARY_LENGTH_INSTRUCTIONS: Record<string, string> = {
  "very-short": "Keep the summary to 2-3 sentences (approximately 50-100 words).",
  short: "Keep the summary to one short paragraph (approximately 100-200 words).",
  medium: "Provide a moderate-length summary (approximately 200-400 words).",
  long: "Provide a thorough summary (approximately 400-800 words).",
  comprehensive: "Provide a comprehensive, in-depth summary (approximately 800-1500 words).",
}

class ClientPromptEngine implements PromptEngine {
  buildSummaryPrompt(
    text: string,
    summaryType: SummaryType,
    summaryLength: SummaryLength,
    language: SummaryLanguage,
    options: SummaryOptions,
    metadata?: { title?: string | null; author?: string | null }
  ): string {
    const parts: string[] = []

    parts.push("You are an expert document summarizer.")
    parts.push("")

    if (metadata?.title) {
      parts.push(`Document Title: ${metadata.title}`)
    }
    if (metadata?.author) {
      parts.push(`Author: ${metadata.author}`)
    }
    parts.push("")

    parts.push("INSTRUCTIONS:")
    parts.push(SUMMARY_TYPE_INSTRUCTIONS[summaryType])
    parts.push(SUMMARY_LENGTH_INSTRUCTIONS[summaryLength])
    parts.push(LANGUAGE_INSTRUCTIONS[language])
    parts.push("")

    if (options.preserveHeadings) {
      parts.push("- Preserve document structure with clear section headings.")
    }
    if (options.keepBulletPoints) {
      parts.push("- Use bullet points for lists and key items.")
    }
    if (options.includeTables) {
      parts.push("- Include key data from tables in the summary.")
    }
    if (options.includeNumbers) {
      parts.push("- Preserve important numerical data and statistics.")
    }
    if (options.includeDates) {
      parts.push("- Include relevant dates and time references.")
    }
    if (options.includeReferences) {
      parts.push("- Mention key references and citations.")
    }
    if (options.includeEquations) {
      parts.push("- Include important equations and formulas.")
    }
    if (options.highlightImportantTopics) {
      parts.push("- Highlight and bold important topics and keywords.")
    }
    if (options.extractKeyFindings) {
      parts.push("- Include a 'Key Findings' section at the end.")
    }
    if (options.extractRecommendations) {
      parts.push("- Include a 'Recommendations' section if applicable.")
    }
    parts.push("")

    parts.push("DOCUMENT TEXT:")
    parts.push("---")
    parts.push(text)
    parts.push("---")

    return parts.join("\n")
  }

  buildChunkPrompt(
    text: string,
    summaryType: SummaryType,
    chunkIndex: number,
    totalChunks: number,
    language: SummaryLanguage
  ): string {
    const parts: string[] = []

    parts.push("You are summarizing a portion of a larger document.")
    parts.push(`This is chunk ${chunkIndex + 1} of ${totalChunks}.`)
    parts.push("")
    parts.push(SUMMARY_TYPE_INSTRUCTIONS[summaryType])
    parts.push(LANGUAGE_INSTRUCTIONS[language])
    parts.push("")
    parts.push("Provide a summary of this chunk that captures the key points.")
    parts.push("If this chunk contains a section transition, note the topic change.")
    parts.push("")
    parts.push("CHUNK TEXT:")
    parts.push("---")
    parts.push(text)
    parts.push("---")

    return parts.join("\n")
  }

  buildMergePrompt(
    chunkSummaries: readonly string[],
    summaryType: SummaryType,
    language: SummaryLanguage
  ): string {
    const parts: string[] = []

    parts.push("You are merging multiple chunk summaries into one cohesive summary.")
    parts.push("")
    parts.push(SUMMARY_TYPE_INSTRUCTIONS[summaryType])
    parts.push(LANGUAGE_INSTRUCTIONS[language])
    parts.push("")
    parts.push("Combine these chunk summaries into a single, coherent summary.")
    parts.push("Remove redundancies and ensure smooth transitions between sections.")
    parts.push("")

    chunkSummaries.forEach((summary, i) => {
      parts.push(`--- Chunk ${i + 1} Summary ---`)
      parts.push(summary)
      parts.push("")
    })

    return parts.join("\n")
  }

  buildSmartExtractionPrompt(
    text: string,
    language: SummaryLanguage
  ): string {
    const parts: string[] = []

    parts.push("Extract structured information from this document.")
    parts.push(LANGUAGE_INSTRUCTIONS[language])
    parts.push("")
    parts.push("Return a JSON object with these fields (use empty arrays if none found):")
    parts.push('- "topics": Main topics/subjects discussed')
    parts.push('- "keywords": Important keywords and phrases')
    parts.push('- "keyTakeaways": Key takeaways and conclusions')
    parts.push('- "actionItems": Action items or next steps mentioned')
    parts.push('- "definitions": Key terms defined in the document')
    parts.push('- "people": People mentioned by name')
    parts.push('- "organizations": Organizations mentioned')
    parts.push('- "dates": Specific dates mentioned')
    parts.push('- "locations": Locations mentioned')
    parts.push('- "statistics": Statistics and numerical data')
    parts.push("")
    parts.push("Return ONLY valid JSON, no other text.")
    parts.push("")
    parts.push("DOCUMENT TEXT:")
    parts.push("---")
    parts.push(text.slice(0, 8000))
    parts.push("---")

    return parts.join("\n")
  }

  dispose(): void {}
}

export function createPromptEngine(): PromptEngine {
  return new ClientPromptEngine()
}
