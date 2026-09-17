// ============================================================
// Translate PDF - Language Detection Engine
// Detects source language of document text
// ============================================================

import type { TranslationLanguage } from "@/types/translatePdf"

export interface LanguageDetectionEngine {
  detectLanguage(text: string): Promise<TranslationLanguage>
  detectLanguageFromPages(pages: readonly { text: string }[]): Promise<TranslationLanguage>
  cancel(): void
  dispose(): void
}

const LANGUAGE_KEYWORDS: Record<string, readonly string[]> = {
  en: ["the", "is", "are", "was", "were", "been", "being", "have", "has", "had", "will", "would", "could", "should", "may", "might", "shall", "can", "need", "dare", "ought", "used"],
  es: ["el", "la", "los", "las", "un", "una", "es", "son", "está", "están", "que", "por", "con", "para", "como", "pero", "más", "muy", "también", "después"],
  fr: ["le", "la", "les", "un", "une", "est", "sont", "que", "pour", "avec", "dans", "mais", "plus", "très", "aussi", "être", "avoir", "faire", "dire", "aller"],
  de: ["der", "die", "das", "ein", "eine", "ist", "sind", "dass", "für", "mit", "aber", "noch", "auch", "nicht", "nach", "über", "auf", "bei", "kann", "soll"],
  pt: ["o", "a", "os", "as", "um", "uma", "é", "são", "que", "para", "com", "como", "mas", "mais", "muito", "também", "depois", "pode", "deve", "está"],
  zh: ["的", "了", "在", "是", "我", "有", "和", "就", "不", "人", "都", "一", "一个", "上", "也", "很", "到", "说", "要", "去"],
  ja: ["の", "に", "は", "を", "た", "が", "で", "て", "と", "し", "れ", "さ", "ある", "いる", "する", "から", "こと", "これ", "それ", "もの"],
  ko: ["의", "에", "는", "을", "를", "이", "가", "은", "는", "하다", "있다", "되다", "그", "이", "저", "것", "수", "등", "년", "월"],
  ar: ["ال", "في", "من", "على", "أن", "إلى", "هذا", "هذه", "التي", "الذي", "كان", "هو", "هي", "لم", "قد", "كل", "بين", "أما", "إذا", "حتى"],
  ru: ["и", "в", "не", "на", "что", "он", "как", "это", "но", "да", "из", "за", "по", "от", "до", "при", "для", "уже", "все", "так"],
  hi: ["के", "की", "का", "है", "में", "को", "से", "पर", "ने", "और", "एक", "था", "थे", "यह", "वह", "तो", "भी", "या", "अब", "जो"],
  ta: ["இது", "அது", "ஒரு", "மற்றும்", "ஆனால்", "அல்லது", "என்று", "அவர்", "அவள்", "அதனால்", "அப்படி", "இப்படி", "செய்து", "வருகிறது", "இருக்கிறது"],
  it: ["il", "la", "le", "un", "una", "è", "sono", "che", "per", "con", "ma", "più", "anche", "dopo", "essere", "fare", "dire", "andare", "come", "quando"],
  nl: ["de", "het", "een", "is", "zijn", "dat", "voor", "met", "maar", "ook", "nog", "bij", "uit", "aan", "door", "over", "kan", "zal", "moet", "heeft"],
  pl: ["i", "w", "na", "nie", "do", "to", "jest", "że", "co", "jak", "ale", "za", "od", "już", "tak", "są", "był", "być", "mieć", "który"],
  th: ["ใน", "ของ", "ที่", "และ", "เป็น", "ไม่", "ได้", "มี", "จะ", "จาก", "กับ", "หรือ", "แต่", "อย่าง", "แล้ว", "นี้", "นั้น", "มาก", "ไป", "มา"],
  vi: ["của", "và", "là", "có", "được", "cho", "với", "này", "đã", "không", "từ", "những", "nhưng", "các", "hay", "còn", "khi", "đến", "rồi", "sẽ"],
  id: ["yang", "dan", "di", "ini", "itu", "dengan", "untuk", "pada", "adalah", "dari", "akan", "juga", "telah", "sudah", "tidak", "bisa", "lebih", "mereka", "kami", "saya"],
  tr: ["bir", "ve", "bu", "da", "de", "için", "ile", "olan", "ama", "daha", "çok", "var", "yok", "gibi", "sonra", "kadar", "bile", "hem", "ya", "şey"],
}

const CHARS_PER_SAMPLE = 500

class ClientLanguageDetectionEngine implements LanguageDetectionEngine {
  private cancelled = false

  async detectLanguage(text: string): Promise<TranslationLanguage> {
    this.cancelled = false
    const sample = text.slice(0, CHARS_PER_SAMPLE * 3).toLowerCase()

    if (this.cancelled) return "en"

    const scores: Partial<Record<TranslationLanguage, number>> = {}

    for (const [lang, keywords] of Object.entries(LANGUAGE_KEYWORDS)) {
      let score = 0
      for (const kw of keywords) {
        const regex = new RegExp(`\\b${kw}\\b`, "gi")
        const matches = sample.match(regex)
        if (matches) score += matches.length
      }
      scores[lang as TranslationLanguage] = score
    }

    const hasCJK = /[\u4e00-\u9fff\u3040-\u309f\u30a0-\u30ff\uac00-\ud7af]/.test(sample)
    if (hasCJK) {
      const cnCount = (sample.match(/[\u4e00-\u9fff]/g) || []).length
      const jpCount = (sample.match(/[\u3040-\u309f\u30a0-\u30ff]/g) || []).length
      const koCount = (sample.match(/[\uac00-\ud7af]/g) || []).length
      if (jpCount > 5) scores.ja = (scores.ja || 0) + 50
      if (koCount > 5) scores.ko = (scores.ko || 0) + 50
      if (cnCount > 5 && jpCount < 3) scores.zh = (scores.zh || 0) + 50
    }

    const hasArabic = /[\u0600-\u06ff]/.test(sample)
    if (hasArabic) scores.ar = (scores.ar || 0) + 50

    const hasCyrillic = /[\u0400-\u04ff]/.test(sample)
    if (hasCyrillic) scores.ru = (scores.ru || 0) + 50

    const hasDevanagari = /[\u0900-\u097f]/.test(sample)
    if (hasDevanagari) scores.hi = (scores.hi || 0) + 50

    const hasTamil = /[\u0b80-\u0bff]/.test(sample)
    if (hasTamil) scores.ta = (scores.ta || 0) + 50

    let bestLang: TranslationLanguage = "en"
    let bestScore = 0
    for (const [lang, score] of Object.entries(scores)) {
      if ((score || 0) > bestScore) {
        bestScore = score || 0
        bestLang = lang as TranslationLanguage
      }
    }

    return bestLang
  }

  async detectLanguageFromPages(pages: readonly { text: string }[]): Promise<TranslationLanguage> {
    const sampleText = pages
      .slice(0, 10)
      .map((p) => p.text)
      .join("\n\n")
    return this.detectLanguage(sampleText)
  }

  cancel(): void {
    this.cancelled = true
  }

  dispose(): void {
    this.cancelled = false
  }
}

export function createLanguageDetectionEngine(): LanguageDetectionEngine {
  return new ClientLanguageDetectionEngine()
}
