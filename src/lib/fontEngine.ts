// ============================================================
// Font Engine - Enterprise-grade font management
// Handles embedded fonts, font substitution, and metrics
// ============================================================

import { PDFDocument, StandardFonts } from "pdf-lib"
import fontkit from "@pdf-lib/fontkit"

// Font family to standard PDF font mapping with quality scores
const FONT_QUALITY_MAP: Record<string, {
  standardFont: string
  qualityScore: number
  substitutes: string[]
}> = {
  "Calibri": { standardFont: "Helvetica", qualityScore: 0.7, substitutes: ["Arial", "Helvetica"] },
  "Arial": { standardFont: "Helvetica", qualityScore: 0.8, substitutes: ["Helvetica", "Calibri"] },
  "Times New Roman": { standardFont: "Times-Roman", qualityScore: 0.9, substitutes: ["Times-Roman", "Georgia"] },
  "Courier New": { standardFont: "Courier", qualityScore: 0.9, substitutes: ["Courier", "Consolas"] },
  "Verdana": { standardFont: "Helvetica", qualityScore: 0.6, substitutes: ["Arial", "Helvetica"] },
  "Georgia": { standardFont: "Times-Roman", qualityScore: 0.7, substitutes: ["Times New Roman", "Times-Roman"] },
  "Tahoma": { standardFont: "Helvetica", qualityScore: 0.6, substitutes: ["Arial", "Helvetica"] },
  "Trebuchet MS": { standardFont: "Helvetica", qualityScore: 0.6, substitutes: ["Arial", "Helvetica"] },
  "Comic Sans MS": { standardFont: "Helvetica", qualityScore: 0.5, substitutes: ["Arial", "Helvetica"] },
  "Impact": { standardFont: "Helvetica-Bold", qualityScore: 0.5, substitutes: ["Arial Black", "Helvetica-Bold"] },
  "Lucida Console": { standardFont: "Courier", qualityScore: 0.7, substitutes: ["Courier New", "Courier"] },
  "Microsoft Sans Serif": { standardFont: "Helvetica", qualityScore: 0.7, substitutes: ["Arial", "Helvetica"] },
  "Segoe UI": { standardFont: "Helvetica", qualityScore: 0.7, substitutes: ["Arial", "Helvetica"] },
  "Cambria": { standardFont: "Times-Roman", qualityScore: 0.8, substitutes: ["Times New Roman", "Times-Roman"] },
  "Consolas": { standardFont: "Courier", qualityScore: 0.8, substitutes: ["Courier New", "Courier"] },
  "Monaco": { standardFont: "Courier", qualityScore: 0.7, substitutes: ["Courier", "Consolas"] },
  "Helvetica": { standardFont: "Helvetica", qualityScore: 1.0, substitutes: ["Arial", "Calibri"] },
  "Times": { standardFont: "Times-Roman", qualityScore: 1.0, substitutes: ["Times New Roman", "Georgia"] },
  "Courier": { standardFont: "Courier", qualityScore: 1.0, substitutes: ["Courier New", "Consolas"] },
}

// Font metrics for accurate text measurement (units per 1000)
const FONT_METRICS: Record<string, Record<string, number>> = {
  Helvetica: {
    " ": 278, "!": 278, "#": 556, "$": 556, "%": 889, "&": 667,
    "(": 333, ")": 333, "*": 389, "+": 584, ",": 278, "-": 333,
    ".": 278, "/": 278, "0": 556, "1": 556, "2": 556, "3": 556, "4": 556,
    "5": 556, "6": 556, "7": 556, "8": 556, "9": 556, ":": 278, ";": 278,
    "<": 584, "=": 584, ">": 584, "?": 556, "@": 833, A: 667, B: 667,
    C: 722, D: 722, E: 667, F: 611, G: 778, H: 722, I: 278, J: 500,
    K: 667, L: 556, M: 833, N: 722, O: 778, P: 667, Q: 778, R: 722,
    S: 667, T: 611, U: 722, V: 667, W: 944, X: 667, Y: 667, Z: 611,
    a: 556, b: 556, c: 500, d: 556, e: 556, f: 278, g: 556, h: 556,
    i: 222, j: 222, k: 500, l: 222, m: 833, n: 556, o: 556, p: 556,
    q: 556, r: 333, s: 500, t: 278, u: 556, v: 500, w: 722, x: 500,
    y: 500, z: 500,
  },
  "Helvetica-Bold": {
    " ": 278, "!": 333, "#": 556, "$": 556, "%": 889, "&": 722,
    "(": 333, ")": 333, "*": 389, "+": 584, ",": 278, "-": 333,
    ".": 278, "/": 278, "0": 611, "1": 611, "2": 611, "3": 611, "4": 611,
    "5": 611, "6": 611, "7": 611, "8": 611, "9": 611, ":": 333, ";": 333,
    "<": 584, "=": 584, ">": 584, "?": 611, "@": 975, A: 722, B: 722,
    C: 722, D: 722, E: 667, F: 611, G: 778, H: 722, I: 278, J: 556,
    K: 722, L: 611, M: 833, N: 722, O: 778, P: 667, Q: 778, R: 722,
    S: 667, T: 611, U: 722, V: 667, W: 944, X: 667, Y: 667, Z: 611,
    a: 556, b: 611, c: 556, d: 611, e: 556, f: 278, g: 611, h: 611,
    i: 278, j: 278, k: 556, l: 278, m: 889, n: 611, o: 611, p: 611,
    q: 611, r: 389, s: 556, t: 333, u: 611, v: 556, w: 778, x: 556,
    y: 556, z: 500,
  },
  "Times-Roman": {
    " ": 250, "!": 333, "#": 500, "$": 500, "%": 833, "&": 778,
    "(": 333, ")": 333, "*": 500, "+": 564, ",": 250, "-": 333,
    ".": 250, "/": 333, "0": 500, "1": 500, "2": 500, "3": 500, "4": 500,
    "5": 500, "6": 500, "7": 500, "8": 500, "9": 500, ":": 333, ";": 333,
    "<": 564, "=": 564, ">": 564, "?": 500, "@": 933, A: 722, B: 667,
    C: 722, D: 722, E: 611, F: 556, G: 722, H: 722, I: 333, J: 389,
    K: 722, L: 611, M: 889, N: 722, O: 722, P: 667, Q: 778, R: 722,
    S: 556, T: 667, U: 722, V: 722, W: 944, X: 722, Y: 722, Z: 611,
    a: 444, b: 500, c: 444, d: 500, e: 444, f: 333, g: 500, h: 500,
    i: 278, j: 278, k: 500, l: 278, m: 722, n: 500, o: 500, p: 500,
    q: 500, r: 333, s: 389, t: 278, u: 500, v: 444, w: 722, x: 500,
    y: 444, z: 389,
  },
  Courier: {
    " ": 600, "!": 600, "#": 600, "$": 600, "%": 600, "&": 600,
    "(": 600, ")": 600, "*": 600, "+": 600, ",": 600, "-": 600,
    ".": 600, "/": 600, "0": 600, "1": 600, "2": 600, "3": 600, "4": 600,
    "5": 600, "6": 600, "7": 600, "8": 600, "9": 600, ":": 600, ";": 600,
    "<": 600, "=": 600, ">": 600, "?": 600, "@": 600, A: 600, B: 600,
    C: 600, D: 600, E: 600, F: 600, G: 600, H: 600, I: 600, J: 600,
    K: 600, L: 600, M: 600, N: 600, O: 600, P: 600, Q: 600, R: 600,
    S: 600, T: 600, U: 600, V: 600, W: 600, X: 600, Y: 600, Z: 600,
    a: 600, b: 600, c: 600, d: 600, e: 600, f: 600, g: 600, h: 600,
    i: 600, j: 600, k: 600, l: 600, m: 600, n: 600, o: 600, p: 600,
    q: 600, r: 600, s: 600, t: 600, u: 600, v: 600, w: 600, x: 600,
    y: 600, z: 600,
  },
}

export interface EmbeddedFont {
  readonly family: string
  readonly bold: boolean
  readonly italic: boolean
  readonly fontData: Uint8Array
  readonly pdfFont: any
  readonly metrics: FontMetrics
}

export interface FontMetrics {
  readonly ascent: number
  readonly descent: number
  readonly lineGap: number
  readonly capHeight: number
  readonly xHeight: number
  readonly characters: Record<string, number>
}

export interface FontSubstitution {
  readonly original: string
  readonly substitute: string
  readonly qualityScore: number
  readonly reason: string
}

/**
 * Enterprise-grade font engine for PDF generation
 */
export class FontEngine {
  private pdfDoc: PDFDocument
  private embeddedFonts: Map<string, EmbeddedFont> = new Map()
  private standardFonts: Map<string, any> = new Map()
  private fontkitRegistered = false

  constructor(pdfDoc: PDFDocument) {
    this.pdfDoc = pdfDoc
    this.registerFontkit()
    this.loadStandardFonts()
  }

  /**
   * Register fontkit for custom font embedding
   */
  private registerFontkit(): void {
    if (!this.fontkitRegistered) {
      try {
        this.pdfDoc.registerFontkit(fontkit as any)
        this.fontkitRegistered = true
      } catch (error) {
        console.warn("Failed to register fontkit:", error)
      }
    }
  }

  /**
   * Load all standard PDF fonts
   */
  private async loadStandardFonts(): Promise<void> {
    const standardFontNames: Array<{ name: string; font: keyof typeof StandardFonts }> = [
      { name: "Helvetica", font: "Helvetica" },
      { name: "Helvetica-Bold", font: "HelveticaBold" },
      { name: "Helvetica-Oblique", font: "HelveticaOblique" },
      { name: "Helvetica-BoldOblique", font: "HelveticaBoldOblique" },
      { name: "Times-Roman", font: "TimesRoman" },
      { name: "Times-Bold", font: "TimesRomanBold" },
      { name: "Times-Italic", font: "TimesRomanItalic" },
      { name: "Times-BoldItalic", font: "TimesRomanBoldItalic" },
      { name: "Courier", font: "Courier" },
      { name: "Courier-Bold", font: "CourierBold" },
      { name: "Courier-Oblique", font: "CourierOblique" },
      { name: "Courier-BoldOblique", font: "CourierBoldOblique" },
    ]

    for (const { name, font } of standardFontNames) {
      try {
        const embeddedFont = await this.pdfDoc.embedFont(StandardFonts[font])
        this.standardFonts.set(name, embeddedFont)
      } catch (error) {
        console.warn(`Failed to load standard font ${name}:`, error)
      }
    }
  }

  /**
   * Get the best font for a given family name
   */
  getFont(
    family: string,
    bold: boolean = false,
    italic: boolean = false
  ): any {
    const fontKey = this.getFontKey(family, bold, italic)
    
    // Check embedded fonts first
    if (this.embeddedFonts.has(fontKey)) {
      return this.embeddedFonts.get(fontKey)!.pdfFont
    }

    // Check standard fonts
    const standardKey = this.getStandardFontKey(family, bold, italic)
    if (this.standardFonts.has(standardKey)) {
      return this.standardFonts.get(standardKey)
    }

    // Fallback to Helvetica
    return this.standardFonts.get("Helvetica") || this.standardFonts.values().next().value
  }

  /**
   * Get font metrics for text measurement
   */
  getFontMetrics(family: string, bold: boolean = false): Record<string, number> {
    const standardKey = this.getStandardFontKey(family, bold, false)
    return FONT_METRICS[standardKey] || FONT_METRICS["Helvetica"]
  }

  /**
   * Measure text width using font metrics
   */
  measureTextWidth(
    text: string,
    family: string,
    fontSize: number,
    bold: boolean = false
  ): number {
    const metrics = this.getFontMetrics(family, bold)
    const scale = fontSize / 1000

    let width = 0
    for (const char of text) {
      width += metrics[char] || metrics[" "] || 278
    }
    return width * scale
  }

  /**
   * Embed a custom font from font data
   */
  async embedCustomFont(
    family: string,
    fontData: Uint8Array,
    bold: boolean = false,
    italic: boolean = false
  ): Promise<EmbeddedFont | null> {
    const fontKey = this.getFontKey(family, bold, italic)
    
    if (this.embeddedFonts.has(fontKey)) {
      return this.embeddedFonts.get(fontKey)!
    }

    try {
      const pdfFont = await this.pdfDoc.embedFont(fontData)
      
      const embeddedFont: EmbeddedFont = {
        family,
        bold,
        italic,
        fontData,
        pdfFont,
        metrics: this.extractFontMetrics(fontData),
      }

      this.embeddedFonts.set(fontKey, embeddedFont)
      return embeddedFont
    } catch (error) {
      console.warn(`Failed to embed font ${family}:`, error)
      return null
    }
  }

  /**
   * Get font substitution recommendation
   */
  getFontSubstitution(family: string): FontSubstitution {
    const fontInfo = FONT_QUALITY_MAP[family]
    
    if (!fontInfo) {
      return {
        original: family,
        substitute: "Helvetica",
        qualityScore: 0.5,
        reason: "Unknown font family",
      }
    }

    return {
      original: family,
      substitute: fontInfo.standardFont,
      qualityScore: fontInfo.qualityScore,
      reason: fontInfo.qualityScore < 0.8 ? "Using standard PDF font fallback" : "Direct mapping available",
    }
  }

  /**
   * Check if a font family needs substitution
   */
  needsSubstitution(family: string): boolean {
    const fontInfo = FONT_QUALITY_MAP[family]
    return !fontInfo || fontInfo.qualityScore < 0.9
  }

  /**
   * Get all available fonts
   */
  getAvailableFonts(): string[] {
    const fonts = new Set<string>()
    
    for (const key of this.standardFonts.keys()) {
      fonts.add(key)
    }
    
    for (const key of this.embeddedFonts.keys()) {
      fonts.add(key)
    }
    
    return Array.from(fonts)
  }

  /**
   * Get font quality score
   */
  getFontQualityScore(family: string): number {
    const fontInfo = FONT_QUALITY_MAP[family]
    return fontInfo?.qualityScore || 0.5
  }

  private getFontKey(family: string, bold: boolean, italic: boolean): string {
    let key = family.toLowerCase()
    if (bold) key += "-bold"
    if (italic) key += "-italic"
    return key
  }

  private getStandardFontKey(family: string, bold: boolean, italic: boolean): string {
    const fontInfo = FONT_QUALITY_MAP[family]
    const baseFont = fontInfo?.standardFont || "Helvetica"
    
    if (bold && italic) {
      if (baseFont === "Helvetica") return "Helvetica-BoldOblique"
      if (baseFont === "Times-Roman") return "Times-BoldItalic"
      if (baseFont === "Courier") return "Courier-BoldOblique"
    }
    if (bold) {
      if (baseFont === "Helvetica") return "Helvetica-Bold"
      if (baseFont === "Times-Roman") return "Times-Bold"
      if (baseFont === "Courier") return "Courier-Bold"
    }
    if (italic) {
      if (baseFont === "Helvetica") return "Helvetica-Oblique"
      if (baseFont === "Times-Roman") return "Times-Italic"
      if (baseFont === "Courier") return "Courier-Oblique"
    }
    
    return baseFont
  }

  private extractFontMetrics(_fontData: Uint8Array): FontMetrics {
    // Default metrics - in a real implementation, you would parse the font file
    return {
      ascent: 800,
      descent: -200,
      lineGap: 0,
      capHeight: 700,
      xHeight: 500,
      characters: FONT_METRICS["Helvetica"],
    }
  }
}

/**
 * Create a font engine instance
 */
export function createFontEngine(pdfDoc: PDFDocument): FontEngine {
  return new FontEngine(pdfDoc)
}

/**
 * Get font family with fallback
 */
export function getFontFamilyWithFallback(family: string): string {
  const fontInfo = FONT_QUALITY_MAP[family]
  return fontInfo?.standardFont || "Helvetica"
}

/**
 * Check if font is available in standard PDF fonts
 */
export function isStandardPdfFont(family: string): boolean {
  const fontInfo = FONT_QUALITY_MAP[family]
  return fontInfo?.qualityScore === 1.0
}
