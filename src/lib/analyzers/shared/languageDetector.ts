/**
 * Language Detector
 *
 * Detects the language of text content using character frequency analysis
 * and common word patterns. Lightweight, no external dependencies.
 */

import type { LanguageInfo, DetectedLanguage } from '../types';

// Common words by language (top 20 most frequent)
const LANGUAGE_PATTERNS: Record<string, readonly string[]> = {
  en: ['the', 'be', 'to', 'of', 'and', 'a', 'in', 'that', 'have', 'i', 'it', 'for', 'not', 'on', 'with', 'he', 'as', 'you', 'do', 'at'],
  es: ['de', 'la', 'el', 'en', 'que', 'los', 'del', 'las', 'un', 'por', 'con', 'una', 'para', 'al', 'lo', 'como', 'más', 'pero', 'sus', 'le'],
  fr: ['de', 'le', 'la', 'et', 'les', 'des', 'un', 'une', 'du', 'en', 'est', 'que', 'pour', 'dans', 'qui', 'sur', 'pas', 'plus', 'au', 'par'],
  de: ['der', 'die', 'und', 'in', 'den', 'von', 'zu', 'das', 'mit', 'sich', 'des', 'auf', 'für', 'ist', 'im', 'dem', 'nicht', 'ein', 'eine', 'als'],
  it: ['di', 'che', 'è', 'la', 'il', 'un', 'a', 'del', 'in', 'una', 'per', 'sono', 'da', 'con', 'non', 'dei', 'alle', 'lo', 'si', 'come'],
  pt: ['de', 'que', 'do', 'da', 'em', 'um', 'para', 'com', 'uma', 'os', 'no', 'se', 'na', 'por', 'mais', 'dos', 'como', 'mas', 'foi', 'ao'],
  nl: ['de', 'het', 'een', 'van', 'en', 'in', 'is', 'dat', 'op', 'te', 'zijn', 'voor', 'met', 'niet', 'aan', 'er', 'maar', 'om', 'ook', 'nog'],
  ru: ['и', 'в', 'не', 'на', 'я', 'что', 'он', 'как', 'это', 'по', 'но', 'из', 'за', 'мы', 'вы', 'все', 'так', 'его', 'она', 'при'],
  zh: ['的', '一', '是', '在', '不', '了', '有', '和', '人', '这', '中', '大', '为', '上', '个', '国', '我', '以', '要', '他'],
  ja: ['の', 'に', 'は', 'を', 'た', 'が', 'で', 'て', 'と', 'し', 'れ', 'さ', 'ある', 'いる', 'も', 'する', 'から', 'な', 'こと', 'として'],
  ko: ['이', '의', '에', '는', '을', '를', '한', '들', '과', '로', '에서', '으로', '와', '도', '는', '다', '의', '가', '에', '한'],
  ar: ['في', 'من', 'على', 'أن', 'إلى', 'هذا', 'التي', 'الذي', 'كان', 'هو', 'هي', 'تم', 'أو', 'لا', 'بل', 'بعد', 'قبل', 'حتى', 'عند', 'بين'],
};

// Character range indicators
const CHAR_RANGES: Array<{ regex: RegExp; lang: string; weight: number }> = [
  { regex: /[\u0400-\u04FF]/g, lang: 'ru', weight: 0.9 },
  { regex: /[\u4E00-\u9FFF]/g, lang: 'zh', weight: 0.95 },
  { regex: /[\u3040-\u309F\u30A0-\u30FF]/g, lang: 'ja', weight: 0.95 },
  { regex: /[\uAC00-\uD7AF]/g, lang: 'ko', weight: 0.95 },
  { regex: /[\u0600-\u06FF]/g, lang: 'ar', weight: 0.9 },
  { regex: /[\u0900-\u097F]/g, lang: 'hi', weight: 0.85 },
];

/**
 * Detect language from text content
 */
export function detectLanguage(text: string): LanguageInfo {
  if (!text || text.trim().length === 0) {
    return {
      primaryLanguage: 'unknown',
      languages: [],
      confidence: 0,
    };
  }

  const normalized = text.toLowerCase().replace(/[^\p{L}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
  const words = normalized.split(' ').filter((w) => w.length > 1);
  const totalWords = words.length;

  if (totalWords === 0) {
    return { primaryLanguage: 'unknown', languages: [], confidence: 0 };
  }

  // Check character ranges first
  for (const { regex, lang, weight } of CHAR_RANGES) {
    const matches = (text.match(regex) || []).length;
    if (matches > text.length * 0.05) {
      return {
        primaryLanguage: lang,
        languages: [{ code: lang, name: getLanguageName(lang), confidence: weight }],
        confidence: weight,
      };
    }
  }

  // Word frequency analysis
  const scores: Map<string, number> = new Map();

  for (const [lang, pattern] of Object.entries(LANGUAGE_PATTERNS)) {
    let matches = 0;
    for (const word of words) {
      if (pattern.includes(word)) {
        matches++;
      }
    }
    const score = matches / Math.min(totalWords, 50);
    if (score > 0.05) {
      scores.set(lang, score);
    }
  }

  // Sort by score
  const sorted = Array.from(scores.entries()).sort((a, b) => b[1] - a[1]);

  if (sorted.length === 0) {
    return { primaryLanguage: 'en', languages: [{ code: 'en', name: 'English', confidence: 0.3 }], confidence: 0.3 };
  }

  const detected: DetectedLanguage[] = sorted.slice(0, 5).map(([code, score]) => ({
    code,
    name: getLanguageName(code),
    confidence: Math.min(score * 3, 1),
  }));

  return {
    primaryLanguage: detected[0].code,
    languages: detected,
    confidence: detected[0].confidence,
  };
}

function getLanguageName(code: string): string {
  const names: Record<string, string> = {
    en: 'English', es: 'Spanish', fr: 'French', de: 'German',
    it: 'Italian', pt: 'Portuguese', nl: 'Dutch', ru: 'Russian',
    zh: 'Chinese', ja: 'Japanese', ko: 'Korean', ar: 'Arabic',
    hi: 'Hindi', sv: 'Swedish', pl: 'Polish', tr: 'Turkish',
    vi: 'Vietnamese', th: 'Thai', id: 'Indonesian', ms: 'Malay',
  };
  return names[code] || code.toUpperCase();
}

/**
 * Quick language hint from file extension or metadata
 */
export function guessLanguageFromMetadata(
  fileName: string,
  metadata?: { title?: string; author?: string; keywords?: readonly string[] },
): string | null {
  const name = fileName.toLowerCase();
  if (name.includes('_en') || name.includes('-en') || name.includes('.en.')) return 'en';
  if (name.includes('_es') || name.includes('-es')) return 'es';
  if (name.includes('_fr') || name.includes('-fr')) return 'fr';
  if (name.includes('_de') || name.includes('-de')) return 'de';
  if (name.includes('_ja') || name.includes('-ja')) return 'ja';
  if (name.includes('_zh') || name.includes('-zh')) return 'zh';
  return metadata?.title ? null : null;
}
