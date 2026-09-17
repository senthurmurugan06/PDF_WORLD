// ============================================================
// Font Handler
// Manages font loading, measurement, and rendering for PDF generation
// ============================================================

import { PDFDocument, StandardFonts, PDFFont } from "pdf-lib"

let _fontContextIdCounter = 0
const _fontContextIds = new WeakMap<object, number>()

function _getFontContextId(ctx: object): number {
  let id = _fontContextIds.get(ctx)
  if (id === undefined) {
    id = ++_fontContextIdCounter
    _fontContextIds.set(ctx, id)
  }
  return id
}

export interface FontInfo {
  readonly name: string
  readonly family: string
  readonly weight: "normal" | "bold"
  readonly style: "normal" | "italic" | "oblique"
  readonly metrics: FontMetrics
}

export interface FontMetrics {
  readonly width: number
  readonly height: number
  readonly ascent: number
  readonly descent: number
  readonly lineGap: number
  readonly chars: Record<string, number>
}

export interface TextMeasurement {
  readonly width: number
  readonly height: number
  readonly lines: readonly string[]
  readonly lineCount: number
  readonly lineHeight: number
}

// Standard PDF font metrics (units per 1000)
const STANDARD_FONT_METRICS: Record<string, FontMetrics> = {
  Helvetica: {
    width: 600,
    height: 1000,
    ascent: 718,
    descent: -207,
    lineGap: 0,
    chars: {
      " ": 278, "!": 278, "\"": 355, "#": 556, "$": 556, "%": 889, "&": 667,
      "'": 191, "(": 333, ")": 333, "*": 389, "+": 584, ",": 278, "-": 333,
      ".": 278, "/": 278, "0": 556, "1": 556, "2": 556, "3": 556, "4": 556,
      "5": 556, "6": 556, "7": 556, "8": 556, "9": 556, ":": 278, ";": 278,
      "<": 584, "=": 584, ">": 584, "?": 556, "@": 833, A: 667, B: 667,
      C: 722, D: 722, E: 667, F: 611, G: 778, H: 722, I: 278, J: 500,
      K: 667, L: 556, M: 833, N: 722, O: 778, P: 667, Q: 778, R: 722,
      S: 667, T: 611, U: 722, V: 667, W: 944, X: 667, Y: 667, Z: 611,
      "[": 333, "\\": 278, "]": 333, "^": 584, _: 556, "`": 191,
      a: 556, b: 556, c: 500, d: 556, e: 556, f: 278, g: 556, h: 556,
      i: 222, j: 222, k: 500, l: 222, m: 833, n: 556, o: 556, p: 556,
      q: 556, r: 333, s: 500, t: 278, u: 556, v: 500, w: 722, x: 500,
      y: 500, z: 500, "{": 333, "|": 260, "}": 333, "~": 584,
    },
  },
  "Helvetica-Bold": {
    width: 600,
    height: 1000,
    ascent: 718,
    descent: -207,
    lineGap: 0,
    chars: {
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
  },
  "Helvetica-Oblique": {
    width: 600,
    height: 1000,
    ascent: 718,
    descent: -207,
    lineGap: 0,
    chars: {
      " ": 278, "!": 278, "\"": 355, "#": 556, "$": 556, "%": 889, "&": 667,
      "'": 191, "(": 333, ")": 333, "*": 389, "+": 584, ",": 278, "-": 333,
      ".": 278, "/": 278, "0": 556, "1": 556, "2": 556, "3": 556, "4": 556,
      "5": 556, "6": 556, "7": 556, "8": 556, "9": 556, ":": 278, ";": 278,
      "<": 584, "=": 584, ">": 584, "?": 556, "@": 833, A: 667, B: 667,
      C: 722, D: 722, E: 667, F: 611, G: 778, H: 722, I: 278, J: 500,
      K: 667, L: 556, M: 833, N: 722, O: 778, P: 667, Q: 778, R: 722,
      S: 667, T: 611, U: 722, V: 667, W: 944, X: 667, Y: 667, Z: 611,
      "[": 333, "\\": 278, "]": 333, "^": 584, _: 556, "`": 191,
      a: 556, b: 556, c: 500, d: 556, e: 556, f: 278, g: 556, h: 556,
      i: 222, j: 222, k: 500, l: 222, m: 833, n: 556, o: 556, p: 556,
      q: 556, r: 333, s: 500, t: 278, u: 556, v: 500, w: 722, x: 500,
      y: 500, z: 500, "{": 333, "|": 260, "}": 333, "~": 584,
    },
  },
  "Helvetica-BoldOblique": {
    width: 600,
    height: 1000,
    ascent: 718,
    descent: -207,
    lineGap: 0,
    chars: {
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
  },
  "Times-Roman": {
    width: 600,
    height: 1000,
    ascent: 683,
    descent: -217,
    lineGap: 0,
    chars: {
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
  },
  "Times-Bold": {
    width: 600,
    height: 1000,
    ascent: 683,
    descent: -217,
    lineGap: 0,
    chars: {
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
  },
  "Times-Italic": {
    width: 600,
    height: 1000,
    ascent: 683,
    descent: -217,
    lineGap: 0,
    chars: {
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
  },
  "Times-BoldItalic": {
    width: 600,
    height: 1000,
    ascent: 683,
    descent: -217,
    lineGap: 0,
    chars: {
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
  },
}

// Font family mapping
const FONT_FAMILY_MAP: Record<string, string> = {
  "arial": "Helvetica",
  "helvetica": "Helvetica",
  "times new roman": "Times-Roman",
  "times": "Times-Roman",
  "courier": "Courier",
  "courier new": "Courier",
  "georgia": "Times-Roman",
  "verdana": "Helvetica",
  "tahoma": "Helvetica",
  "trebuchet ms": "Helvetica",
  "comic sans ms": "Helvetica",
  "impact": "Helvetica",
  "lucida console": "Courier",
  "palatino linotype": "Times-Roman",
  "book antiqua": "Times-Roman",
  "garamond": "Times-Roman",
  "cambria": "Times-Roman",
  "calibri": "Helvetica",
  "candara": "Helvetica",
  "consolas": "Courier",
  "constantia": "Times-Roman",
  "corbel": "Helvetica",
}

export class FontHandler {
  private readonly fontCache: Map<string, PDFFont> = new Map()
  private readonly metricsCache: Map<string, FontMetrics> = new Map()

  /**
   * Get PDF font for given style
   */
  async getFont(
    pdfDoc: PDFDocument,
    bold: boolean = false,
    italic: boolean = false
  ): Promise<PDFFont> {
    let fontName: string
    if (bold && italic) {
      fontName = "Helvetica-BoldOblique"
    } else if (bold) {
      fontName = "Helvetica-Bold"
    } else if (italic) {
      fontName = "Helvetica-Oblique"
    } else {
      fontName = "Helvetica"
    }

    const cacheKey = `${_getFontContextId(pdfDoc.context)}-${fontName}`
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
      default:
        font = await pdfDoc.embedFont(StandardFonts.Helvetica)
    }

    this.fontCache.set(cacheKey, font)
    return font
  }

  /**
   * Get font metrics for given style
   */
  getFontMetrics(bold: boolean = false, italic: boolean = false): FontMetrics {
    let fontName: string
    if (bold && italic) {
      fontName = "Helvetica-BoldOblique"
    } else if (bold) {
      fontName = "Helvetica-Bold"
    } else if (italic) {
      fontName = "Helvetica-Oblique"
    } else {
      fontName = "Helvetica"
    }

    if (this.metricsCache.has(fontName)) {
      return this.metricsCache.get(fontName)!
    }

    const metrics = STANDARD_FONT_METRICS[fontName] || STANDARD_FONT_METRICS["Helvetica"]
    this.metricsCache.set(fontName, metrics)
    return metrics
  }

  /**
   * Measure text width
   */
  measureTextWidth(
    text: string,
    fontSize: number,
    bold: boolean = false,
    italic: boolean = false
  ): number {
    const metrics = this.getFontMetrics(bold, italic)
    const scale = fontSize / 1000

    let width = 0
    for (const char of text) {
      width += metrics.chars[char] || metrics.chars[" "] || 278
    }
    return width * scale
  }

  /**
   * Measure text height
   */
  measureTextHeight(
    fontSize: number,
    lineHeight: number = 1.2
  ): number {
    return fontSize * lineHeight
  }

  /**
   * Wrap text to fit within maxWidth
   */
  wrapText(
    text: string,
    fontSize: number,
    maxWidth: number,
    bold: boolean = false,
    italic: boolean = false
  ): readonly string[] {
    if (!text) return [""]

    const words = text.split(" ")
    const lines: string[] = []
    let currentLine = ""

    for (const word of words) {
      const testLine = currentLine ? `${currentLine} ${word}` : word
      const width = this.measureTextWidth(testLine, fontSize, bold, italic)
      if (width > maxWidth && currentLine) {
        lines.push(currentLine)
        currentLine = word
      } else {
        currentLine = testLine
      }
    }

    if (currentLine) {
      lines.push(currentLine)
    }

    return lines.length > 0 ? lines : [""]
  }

  /**
   * Measure text with wrapping
   */
  measureText(
    text: string,
    fontSize: number,
    maxWidth: number,
    bold: boolean = false,
    italic: boolean = false,
    lineHeight: number = 1.2
  ): TextMeasurement {
    const lines = this.wrapText(text, fontSize, maxWidth, bold, italic)
    const lineHeightPx = this.measureTextHeight(fontSize, lineHeight)

    let maxWidthFound = 0
    for (const line of lines) {
      const width = this.measureTextWidth(line, fontSize, bold, italic)
      maxWidthFound = Math.max(maxWidthFound, width)
    }

    return {
      width: maxWidthFound,
      height: lines.length * lineHeightPx,
      lines,
      lineCount: lines.length,
      lineHeight: lineHeightPx,
    }
  }

  /**
   * Parse color string to RGB values
   */
  parseColor(colorStr: string | undefined): { r: number; g: number; b: number } {
    if (!colorStr) return { r: 0, g: 0, b: 0 }

    // Handle hex colors
    if (colorStr.startsWith("#")) {
      const hex = colorStr.replace("#", "")
      if (hex.length === 6) {
        const r = parseInt(hex.slice(0, 2), 16) / 255
        const g = parseInt(hex.slice(2, 4), 16) / 255
        const b = parseInt(hex.slice(4, 6), 16) / 255
        return { r, g, b }
      }
      if (hex.length === 3) {
        const r = parseInt(hex.slice(0, 1), 16) / 255
        const g = parseInt(hex.slice(1, 2), 16) / 255
        const b = parseInt(hex.slice(2, 3), 16) / 255
        return { r, g, b }
      }
    }

    // Handle rgb() colors
    const rgbMatch = colorStr.match(/rgb\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)/)
    if (rgbMatch) {
      return {
        r: parseInt(rgbMatch[1]) / 255,
        g: parseInt(rgbMatch[2]) / 255,
        b: parseInt(rgbMatch[3]) / 255,
      }
    }

    // Handle named colors
    const namedColors: Record<string, { r: number; g: number; b: number }> = {
      black: { r: 0, g: 0, b: 0 },
      white: { r: 1, g: 1, b: 1 },
      red: { r: 1, g: 0, b: 0 },
      green: { r: 0, g: 1, b: 0 },
      blue: { r: 0, g: 0, b: 1 },
      yellow: { r: 1, g: 1, b: 0 },
      cyan: { r: 0, g: 1, b: 1 },
      magenta: { r: 1, g: 0, b: 1 },
      gray: { r: 0.5, g: 0.5, b: 0.5 },
      grey: { r: 0.5, g: 0.5, b: 0.5 },
    }

    const lowerColor = colorStr.toLowerCase()
    if (namedColors[lowerColor]) {
      return namedColors[lowerColor]
    }

    return { r: 0, g: 0, b: 0 }
  }

  /**
   * Get font family name from CSS font family
   */
  getFontFamily(cssFontFamily: string): string {
    const lower = cssFontFamily.toLowerCase().replace(/['"]/g, "")
    return FONT_FAMILY_MAP[lower] || "Helvetica"
  }

  /**
   * Clear font cache
   */
  clearCache(): void {
    this.fontCache.clear()
    this.metricsCache.clear()
  }
}
