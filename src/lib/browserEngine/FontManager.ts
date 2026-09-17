// ============================================================
// Font Manager
// Font detection, fallback, substitution, caching, embedded fonts
// ============================================================

import { PDFDocument, PDFFont, StandardFonts } from "pdf-lib"

let _fmContextIdCounter = 0
const _fmContextIds = new WeakMap<object, number>()

function _getFmContextId(ctx: object): number {
  let id = _fmContextIds.get(ctx)
  if (id === undefined) {
    id = ++_fmContextIdCounter
    _fmContextIds.set(ctx, id)
  }
  return id
}

export interface FontMetrics {
  readonly width: number
  readonly height: number
  readonly ascent: number
  readonly descent: number
  readonly lineGap: number
}

export interface FontFamilyInfo {
  readonly name: string
  readonly category: "serif" | "sans-serif" | "monospace" | "cursive" | "fantasy"
  readonly weights: readonly number[]
  readonly styles: readonly string[]
  readonly metrics: FontMetrics
}

interface FontMetricEntry {
  readonly width: number
  readonly ascent: number
  readonly descent: number
}

const STANDARD_FONT_METRICS: Record<string, FontMetricEntry> = {
  " ": { width: 278, ascent: 0, descent: 0 },
  "!": { width: 278, ascent: 683, descent: -217 },
  "\"": { width: 355, ascent: 683, descent: -217 },
  "#": { width: 556, ascent: 694, descent: -217 },
  "$": { width: 556, ascent: 722, descent: -222 },
  "%": { width: 889, ascent: 694, descent: -217 },
  "&": { width: 667, ascent: 694, descent: -217 },
  "'": { width: 191, ascent: 683, descent: -217 },
  "(": { width: 333, ascent: 722, descent: -217 },
  ")": { width: 333, ascent: 722, descent: -217 },
  "*": { width: 389, ascent: 694, descent: -217 },
  "+": { width: 584, ascent: 584, descent: -217 },
  ",": { width: 278, ascent: 161, descent: -217 },
  "-": { width: 333, ascent: 278, descent: -167 },
  ".": { width: 278, ascent: 161, descent: -217 },
  "/": { width: 278, ascent: 694, descent: -217 },
  "0": { width: 556, ascent: 694, descent: -217 },
  "1": { width: 556, ascent: 694, descent: -217 },
  "2": { width: 556, ascent: 694, descent: -217 },
  "3": { width: 556, ascent: 694, descent: -217 },
  "4": { width: 556, ascent: 694, descent: -217 },
  "5": { width: 556, ascent: 694, descent: -217 },
  "6": { width: 556, ascent: 694, descent: -217 },
  "7": { width: 556, ascent: 694, descent: -217 },
  "8": { width: 556, ascent: 694, descent: -217 },
  "9": { width: 556, ascent: 694, descent: -217 },
  ":": { width: 278, ascent: 444, descent: -217 },
  ";": { width: 278, ascent: 444, descent: -217 },
  "<": { width: 584, ascent: 584, descent: -217 },
  "=": { width: 584, ascent: 370, descent: -217 },
  ">": { width: 584, ascent: 584, descent: -217 },
  "?": { width: 556, ascent: 694, descent: -217 },
  "@": { width: 833, ascent: 694, descent: -217 },
  A: { width: 667, ascent: 683, descent: -217 },
  B: { width: 667, ascent: 683, descent: -217 },
  C: { width: 722, ascent: 683, descent: -217 },
  D: { width: 722, ascent: 683, descent: -217 },
  E: { width: 667, ascent: 683, descent: -217 },
  F: { width: 611, ascent: 683, descent: -217 },
  G: { width: 778, ascent: 683, descent: -217 },
  H: { width: 722, ascent: 683, descent: -217 },
  I: { width: 278, ascent: 683, descent: -217 },
  J: { width: 500, ascent: 683, descent: -217 },
  K: { width: 667, ascent: 683, descent: -217 },
  L: { width: 556, ascent: 683, descent: -217 },
  M: { width: 833, ascent: 683, descent: -217 },
  N: { width: 722, ascent: 683, descent: -217 },
  O: { width: 778, ascent: 683, descent: -217 },
  P: { width: 667, ascent: 683, descent: -217 },
  Q: { width: 778, ascent: 683, descent: -217 },
  R: { width: 722, ascent: 683, descent: -217 },
  S: { width: 667, ascent: 683, descent: -217 },
  T: { width: 611, ascent: 683, descent: -217 },
  U: { width: 722, ascent: 683, descent: -217 },
  V: { width: 667, ascent: 683, descent: -217 },
  W: { width: 944, ascent: 683, descent: -217 },
  X: { width: 667, ascent: 683, descent: -217 },
  Y: { width: 667, ascent: 683, descent: -217 },
  Z: { width: 611, ascent: 683, descent: -217 },
  "[": { width: 333, ascent: 722, descent: -217 },
  "\\": { width: 278, ascent: 694, descent: -217 },
  "]": { width: 333, ascent: 722, descent: -217 },
  "^": { width: 584, ascent: 683, descent: -217 },
  _: { width: 556, ascent: -217, descent: 0 },
  "`": { width: 333, ascent: 683, descent: -217 },
  a: { width: 556, ascent: 472, descent: -217 },
  b: { width: 556, ascent: 694, descent: -217 },
  c: { width: 500, ascent: 472, descent: -217 },
  d: { width: 556, ascent: 694, descent: -217 },
  e: { width: 556, ascent: 472, descent: -217 },
  f: { width: 278, ascent: 694, descent: -217 },
  g: { width: 556, ascent: 472, descent: -222 },
  h: { width: 556, ascent: 694, descent: -217 },
  i: { width: 222, ascent: 694, descent: -217 },
  j: { width: 222, ascent: 694, descent: -222 },
  k: { width: 500, ascent: 694, descent: -217 },
  l: { width: 222, ascent: 694, descent: -217 },
  m: { width: 833, ascent: 472, descent: -217 },
  n: { width: 556, ascent: 472, descent: -217 },
  o: { width: 556, ascent: 472, descent: -217 },
  p: { width: 556, ascent: 472, descent: -222 },
  q: { width: 556, ascent: 472, descent: -222 },
  r: { width: 333, ascent: 472, descent: -217 },
  s: { width: 500, ascent: 472, descent: -217 },
  t: { width: 278, ascent: 611, descent: -217 },
  u: { width: 556, ascent: 472, descent: -217 },
  v: { width: 500, ascent: 472, descent: -217 },
  w: { width: 722, ascent: 472, descent: -217 },
  x: { width: 500, ascent: 472, descent: -217 },
  y: { width: 500, ascent: 472, descent: -222 },
  z: { width: 500, ascent: 472, descent: -217 },
  "{": { width: 333, ascent: 722, descent: -217 },
  "|": { width: 260, ascent: 722, descent: -217 },
  "}": { width: 333, ascent: 722, descent: -217 },
  "~": { width: 584, ascent: 370, descent: -217 },
}

const FONT_FAMILY_MAP: Record<string, string> = {
  arial: "Helvetica",
  "arial black": "Helvetica",
  helvetica: "Helvetica",
  "times new roman": "Times-Roman",
  times: "Times-Roman",
  courier: "Courier",
  "courier new": "Courier",
  georgia: "Times-Roman",
  verdana: "Helvetica",
  tahoma: "Helvetica",
  "trebuchet ms": "Helvetica",
  "comic sans ms": "Helvetica",
  impact: "Helvetica",
  "lucida console": "Courier",
  "palatino linotype": "Times-Roman",
  "book antiqua": "Times-Roman",
  garamond: "Times-Roman",
  cambria: "Times-Roman",
  calibri: "Helvetica",
  candara: "Helvetica",
  consolas: "Courier",
  constantia: "Times-Roman",
  corbel: "Helvetica",
  "noto sans": "Helvetica",
  "noto serif": "Times-Roman",
  roboto: "Helvetica",
  "open sans": "Helvetica",
  "source sans pro": "Helvetica",
  ubuntu: "Helvetica",
  "dejavu sans": "Helvetica",
  "dejavu serif": "Times-Roman",
  "liberation sans": "Helvetica",
  "liberation serif": "Times-Roman",
  "liberation mono": "Courier",
  droid: "Helvetica",
  "fira code": "Courier",
  "fira sans": "Helvetica",
  "source code pro": "Courier",
  "pt sans": "Helvetica",
  "pt serif": "Times-Roman",
  "pt mono": "Courier",
}

const FONT_FALLBACK_CHAIN: Record<string, readonly string[]> = {
  Helvetica: ["Arial", "Verdana", "Tahoma", "sans-serif"],
  "Times-Roman": ["Times New Roman", "Georgia", "serif"],
  Courier: ["Courier New", "Lucida Console", "monospace"],
}

export class FontManager {
  private readonly fontCache: Map<string, PDFFont> = new Map()
  private readonly metricsCache: Map<string, FontMetrics> = new Map()
  private readonly embeddedFonts: Map<string, PDFFont> = new Map()
  private readonly availableFonts: Set<string> = new Set()

  constructor() {
    this.initializeAvailableFonts()
  }

  private initializeAvailableFonts(): void {
    for (const name of Object.keys(FONT_FAMILY_MAP)) {
      this.availableFonts.add(name.toLowerCase())
    }
  }

  /**
   * Get PDF font for given style
   */
  async getFont(
    pdfDoc: PDFDocument,
    bold: boolean = false,
    italic: boolean = false,
    fontFamily: string = "Helvetica"
  ): Promise<PDFFont> {
    const resolvedFamily = this.resolveFontFamily(fontFamily)
    let fontName: string
    if (bold && italic) {
      fontName = resolvedFamily === "Helvetica" ? "Helvetica-BoldOblique" : resolvedFamily
    } else if (bold) {
      fontName = resolvedFamily === "Helvetica" ? "Helvetica-Bold" : resolvedFamily
    } else if (italic) {
      fontName = resolvedFamily === "Helvetica" ? "Helvetica-Oblique" : resolvedFamily
    } else {
      fontName = resolvedFamily
    }

    const cacheKey = `${_getFmContextId(pdfDoc.context)}-${fontName}`
    if (this.fontCache.has(cacheKey)) {
      return this.fontCache.get(cacheKey)!
    }

    let font: PDFFont
    switch (fontName) {
      case "Helvetica-Bold":
        font = await pdfDoc.embedFont(StandardFonts.HelveticaBold)
        break
      case "Helvetica-Oblique":
        font = await pdfDoc.embedFont(StandardFonts.HelveticaOblique)
        break
      case "Helvetica-BoldOblique":
        font = await pdfDoc.embedFont(StandardFonts.HelveticaBoldOblique)
        break
      case "Times-Roman":
        font = await pdfDoc.embedFont(StandardFonts.TimesRoman)
        break
      case "Times-Bold":
        font = await pdfDoc.embedFont(StandardFonts.TimesRomanBold)
        break
      case "Times-Italic":
        font = await pdfDoc.embedFont(StandardFonts.TimesRomanItalic)
        break
      case "Times-BoldItalic":
        font = await pdfDoc.embedFont(StandardFonts.TimesRomanBoldItalic)
        break
      case "Courier":
        font = await pdfDoc.embedFont(StandardFonts.Courier)
        break
      case "Courier-Bold":
        font = await pdfDoc.embedFont(StandardFonts.CourierBold)
        break
      case "Courier-Oblique":
        font = await pdfDoc.embedFont(StandardFonts.CourierOblique)
        break
      case "Courier-BoldOblique":
        font = await pdfDoc.embedFont(StandardFonts.CourierBoldOblique)
        break
      default:
        font = await pdfDoc.embedFont(StandardFonts.Helvetica)
    }

    this.fontCache.set(cacheKey, font)
    return font
  }

  /**
   * Resolve font family to standard PDF font
   */
  resolveFontFamily(fontFamily: string): string {
    const normalized = fontFamily.toLowerCase().replace(/['"]/g, "")
    return FONT_FAMILY_MAP[normalized] || "Helvetica"
  }

  /**
   * Get fallback fonts for a given font family
   */
  getFallbackFonts(fontFamily: string): readonly string[] {
    const resolved = this.resolveFontFamily(fontFamily)
    return FONT_FALLBACK_CHAIN[resolved] || ["Helvetica"]
  }

  /**
   * Check if a font is available
   */
  isFontAvailable(fontFamily: string): boolean {
    const normalized = fontFamily.toLowerCase().replace(/['"]/g, "")
    return this.availableFonts.has(normalized)
  }

  /**
   * Measure text width using font metrics
   */
  measureText(
    text: string,
    fontSize: number,
    fontFamily: string = "Helvetica",
    bold: boolean = false,
    italic: boolean = false
  ): FontMetrics {
    const cacheKey = `${fontFamily}-${bold}-${italic}-${fontSize}-${text}`
    if (this.metricsCache.has(cacheKey)) {
      return this.metricsCache.get(cacheKey)!
    }

    const scale = fontSize / 1000
    let width = 0
    let maxAscent = 0
    let maxDescent = 0

    for (const char of text) {
      const entry = STANDARD_FONT_METRICS[char]
      if (entry) {
        width += entry.width
        maxAscent = Math.max(maxAscent, entry.ascent)
        maxDescent = Math.min(maxDescent, entry.descent)
      } else {
        width += 500
        maxAscent = Math.max(maxAscent, 683)
        maxDescent = Math.min(maxDescent, -217)
      }
    }

    const metrics: FontMetrics = {
      width: width * scale,
      height: (maxAscent - maxDescent) * scale,
      ascent: maxAscent * scale,
      descent: Math.abs(maxDescent) * scale,
      lineGap: 0,
    }

    this.metricsCache.set(cacheKey, metrics)
    return metrics
  }

  /**
   * Measure text at size
   */
  measureTextAtSize(text: string, font: PDFFont, fontSize: number): number {
    return font.widthOfTextAtSize(text, fontSize)
  }

  /**
   * Parse color string to RGB
   */
  parseColor(colorStr: string | undefined): { r: number; g: number; b: number } {
    if (!colorStr) return { r: 0, g: 0, b: 0 }

    if (colorStr.startsWith("#")) {
      const hex = colorStr.replace("#", "")
      if (hex.length === 6) {
        return {
          r: parseInt(hex.slice(0, 2), 16) / 255,
          g: parseInt(hex.slice(2, 4), 16) / 255,
          b: parseInt(hex.slice(4, 6), 16) / 255,
        }
      }
      if (hex.length === 3) {
        return {
          r: parseInt(hex[0] + hex[0], 16) / 255,
          g: parseInt(hex[1] + hex[1], 16) / 255,
          b: parseInt(hex[2] + hex[2], 16) / 255,
        }
      }
    }

    const rgbMatch = colorStr.match(/rgb\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)/)
    if (rgbMatch) {
      return {
        r: parseInt(rgbMatch[1]) / 255,
        g: parseInt(rgbMatch[2]) / 255,
        b: parseInt(rgbMatch[3]) / 255,
      }
    }

    const namedColors: Record<string, { r: number; g: number; b: number }> = {
      black: { r: 0, g: 0, b: 0 },
      white: { r: 1, g: 1, b: 1 },
      red: { r: 1, g: 0, b: 0 },
      green: { r: 0, g: 0.5, b: 0 },
      blue: { r: 0, g: 0, b: 1 },
      yellow: { r: 1, g: 1, b: 0 },
      cyan: { r: 0, g: 1, b: 1 },
      magenta: { r: 1, g: 0, b: 1 },
      gray: { r: 0.5, g: 0.5, b: 0.5 },
      grey: { r: 0.5, g: 0.5, b: 0.5 },
      orange: { r: 1, g: 0.65, b: 0 },
      purple: { r: 0.5, g: 0, b: 0.5 },
      pink: { r: 1, g: 0.75, b: 0.8 },
      brown: { r: 0.6, g: 0.4, b: 0.2 },
      navy: { r: 0, g: 0, b: 0.5 },
      teal: { r: 0, g: 0.5, b: 0.5 },
      olive: { r: 0.5, g: 0.5, b: 0 },
      maroon: { r: 0.5, g: 0, b: 0 },
      silver: { r: 0.75, g: 0.75, b: 0.75 },
      lime: { r: 0, g: 1, b: 0 },
      aqua: { r: 0, g: 1, b: 1 },
      fuchsia: { r: 1, g: 0, b: 1 },
    }

    const lowerColor = colorStr.toLowerCase().trim()
    if (namedColors[lowerColor]) {
      return namedColors[lowerColor]
    }

    return { r: 0, g: 0, b: 0 }
  }

  /**
   * Clear all caches
   */
  clearCache(): void {
    this.fontCache.clear()
    this.metricsCache.clear()
    this.embeddedFonts.clear()
  }
}
