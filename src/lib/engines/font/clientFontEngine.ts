/**
 * Client Font Engine - Browser-based Font Implementation
 *
 * This engine handles font operations in the browser environment.
 * It provides font loading, metrics calculation, substitution detection,
 * and fallback font selection.
 *
 * Limitations:
 * - Limited font embedding support in browser
 * - Font metrics are approximate
 * - Some fonts may not be available
 */

import type {
  FontEngine,
  FontMetrics,
  GlyphMetrics,
  FontSubstitution,
  EmbeddedFont,
} from './fontEngine';

/**
 * Standard PDF fonts (always available)
 */
const STANDARD_PDF_FONTS = [
  'Helvetica',
  'Helvetica-Bold',
  'Helvetica-Oblique',
  'Helvetica-BoldOblique',
  'Times-Roman',
  'Times-Bold',
  'Times-Italic',
  'Times-BoldItalic',
  'Courier',
  'Courier-Bold',
  'Courier-Oblique',
  'Courier-BoldOblique',
  'Symbol',
  'ZapfDingbats',
];

/**
 * Common font families and their fallbacks
 */
const FONT_FALLBACKS: Record<string, string[]> = {
  Arial: ['Helvetica', 'sans-serif'],
  'Times New Roman': ['Times-Roman', 'serif'],
  Courier: ['Courier', 'monospace'],
  Calibri: ['Arial', 'Helvetica', 'sans-serif'],
  Verdana: ['Arial', 'sans-serif'],
  Georgia: ['Times-Roman', 'serif'],
  'Trebuchet MS': ['Arial', 'sans-serif'],
  'Comic Sans MS': ['Arial', 'sans-serif'],
  Impact: ['Arial', 'sans-serif'],
  'Lucida Console': ['Courier', 'monospace'],
  'Palatino Linotype': ['Times-Roman', 'serif'],
  'Book Antiqua': ['Times-Roman', 'serif'],
};

/**
 * Font metrics database (approximate values)
 */
const FONT_METRICS_DB: Record<string, FontMetrics> = {
  Helvetica: {
    family: 'Helvetica',
    style: 'normal',
    weight: 400,
    unitsPerEm: 1000,
    ascent: 718,
    descent: -207,
    lineGap: 0,
    capHeight: 718,
    xHeight: 523,
    avgCharWidth: 567,
    maxCharWidth: 1277,
    italicAngle: 0,
  },
  'Helvetica-Bold': {
    family: 'Helvetica-Bold',
    style: 'normal',
    weight: 700,
    unitsPerEm: 1000,
    ascent: 718,
    descent: -207,
    lineGap: 0,
    capHeight: 718,
    xHeight: 532,
    avgCharWidth: 616,
    maxCharWidth: 1355,
    italicAngle: 0,
  },
  'Times-Roman': {
    family: 'Times-Roman',
    style: 'normal',
    weight: 400,
    unitsPerEm: 1000,
    ascent: 683,
    descent: -217,
    lineGap: 0,
    capHeight: 662,
    xHeight: 450,
    avgCharWidth: 450,
    maxCharWidth: 983,
    italicAngle: 0,
  },
  Courier: {
    family: 'Courier',
    style: 'normal',
    weight: 400,
    unitsPerEm: 1000,
    ascent: 629,
    descent: -157,
    lineGap: 0,
    capHeight: 562,
    xHeight: 426,
    avgCharWidth: 600,
    maxCharWidth: 600,
    italicAngle: 0,
  },
};

/**
 * Client Font Engine implementation
 *
 * Provides font operations in browser environment.
 */
export class ClientFontEngine implements FontEngine {
  private loadedFonts: Map<string, EmbeddedFont> = new Map();
  private fontCache: Map<string, FontMetrics> = new Map();

  /**
   * Initialize the font engine
   */
  async initialize(): Promise<void> {
    // Pre-load standard PDF fonts
    for (const fontName of STANDARD_PDF_FONTS) {
      const metrics = FONT_METRICS_DB[fontName];
      if (metrics) {
        this.fontCache.set(fontName, metrics);
      }
    }
  }

  /**
   * Load a font from file or URL
   */
  async loadFont(source: string | ArrayBuffer | Uint8Array): Promise<EmbeddedFont> {
    let data: Uint8Array;

    if (typeof source === 'string') {
      // Load from URL
      const response = await fetch(source);
      if (!response.ok) {
        throw new Error(`Failed to load font from ${source}`);
      }
      data = new Uint8Array(await response.arrayBuffer());
    } else if (source instanceof ArrayBuffer) {
      data = new Uint8Array(source);
    } else {
      data = source;
    }

    // Determine font family from data (simplified)
    const family = this.detectFontFamily(data);

    const embeddedFont: EmbeddedFont = {
      family,
      data,
      format: this.detectFontFormat(data),
      metrics: this.getMetrics(family) || this.getDefaultMetrics(family),
    };

    this.loadedFonts.set(family, embeddedFont);
    return embeddedFont;
  }

  /**
   * Get font metrics for a loaded font
   */
  getMetrics(family: string, _weight?: number, _style?: string): FontMetrics | null {
    // Check cache first
    const cached = this.fontCache.get(family);
    if (cached) return cached;

    // Check loaded fonts
    const loaded = this.loadedFonts.get(family);
    if (loaded) return loaded.metrics;

    // Return default metrics for standard fonts
    return this.getDefaultMetrics(family);
  }

  /**
   * Get glyph metrics for a specific character
   */
  getGlyphMetrics(
    family: string,
    charCode: number,
    weight?: number,
    style?: string,
  ): GlyphMetrics | null {
    const metrics = this.getMetrics(family, weight, style);
    if (!metrics) return null;

    // Approximate glyph width based on character
    const char = String.fromCharCode(charCode);
    const isUpperCase = char === char.toUpperCase();
    const width = isUpperCase ? metrics.avgCharWidth * 1.2 : metrics.avgCharWidth * 0.9;

    return {
      charCode,
      width: Math.round(width),
      height: Math.round(metrics.capHeight * 0.12),
      bearingX: 0,
      bearingY: Math.round(metrics.descent),
      advance: Math.round(width),
    };
  }

  /**
   * Find the best substitute font for a given font
   */
  findSubstitute(
    originalFont: string,
    availableFonts?: readonly string[],
  ): FontSubstitution {
    // Check if exact match exists
    if (availableFonts?.includes(originalFont)) {
      return {
        originalFont,
        substitutedFont: originalFont,
        similarity: 1,
        isExactMatch: true,
        warnings: [],
      };
    }

    // Try fallbacks
    const fallbacks = FONT_FALLBACKS[originalFont] || [];
    for (const fallback of fallbacks) {
      if (availableFonts?.includes(fallback) || STANDARD_PDF_FONTS.includes(fallback)) {
        return {
          originalFont,
          substitutedFont: fallback,
          similarity: 0.8,
          isExactMatch: false,
          warnings: [`Font "${originalFont}" substituted with "${fallback}"`],
        };
      }
    }

    // Default to Helvetica
    return {
      originalFont,
      substitutedFont: 'Helvetica',
      similarity: 0.5,
      isExactMatch: false,
      warnings: [
        `Font "${originalFont}" not found, using "Helvetica"`,
        'Text appearance may differ from original',
      ],
    };
  }

  /**
   * Get kerning between two characters
   */
  getKerning(
    _family: string,
    left: string,
    right: string,
    _weight?: number,
    _style?: string,
  ): number {
    // Simplified kerning - returns 0 for most pairs
    const kerningPairs: Record<string, number> = {
      AV: -120,
      AW: -120,
      AT: -120,
      AY: -120,
      FA: -40,
      LT: -40,
      LV: -80,
      PA: -40,
      TA: -40,
      TO: -40,
      TY: -40,
      VA: -120,
      Vo: -40,
      WA: -120,
      Ya: -40,
    };

    const pair = `${left}${right}`;
    return kerningPairs[pair] || 0;
  }

  /**
   * Measure text width
   */
  measureTextWidth(
    text: string,
    family: string,
    fontSize: number,
    weight?: number,
    style?: string,
  ): number {
    const metrics = this.getMetrics(family, weight, style);
    if (!metrics) return text.length * fontSize * 0.6;

    // Calculate width based on metrics
    let width = 0;
    for (let i = 0; i < text.length; i++) {
      const charCode = text.charCodeAt(i);
      const glyphMetrics = this.getGlyphMetrics(family, charCode, weight, style);
      if (glyphMetrics) {
        width += glyphMetrics.width;
      } else {
        width += metrics.avgCharWidth;
      }

      // Add kerning
      if (i < text.length - 1) {
        width += this.getKerning(family, text[i], text[i + 1], weight, style);
      }
    }

    return (width / metrics.unitsPerEm) * fontSize;
  }

  /**
   * Get line height for a font
   */
  getLineHeight(
    family: string,
    fontSize: number,
    weight?: number,
    style?: string,
    lineSpacing?: number,
  ): number {
    const metrics = this.getMetrics(family, weight, style);
    if (!metrics) return fontSize * 1.2;

    const baseHeight = (metrics.ascent - metrics.descent + metrics.lineGap) / metrics.unitsPerEm;
    const spacing = lineSpacing ?? 1.2;

    return fontSize * baseHeight * spacing;
  }

  /**
   * Check if a font is loaded
   */
  isFontLoaded(family: string): boolean {
    return this.loadedFonts.has(family) || this.fontCache.has(family);
  }

  /**
   * Get all loaded fonts
   */
  getLoadedFonts(): readonly string[] {
    return Array.from(new Set([
      ...this.loadedFonts.keys(),
      ...this.fontCache.keys(),
    ]));
  }

  /**
   * Dispose of font resources
   */
  dispose(): void {
    this.loadedFonts.clear();
    this.fontCache.clear();
  }

  /**
   * Detect font family from font data (simplified)
   */
  private detectFontFamily(_data: Uint8Array): string {
    // Simplified detection - in real implementation, parse font tables
    return 'Unknown';
  }

  /**
   * Detect font format from data
   */
  private detectFontFormat(data: Uint8Array): 'truetype' | 'opentype' | 'woff' | 'woff2' {
    // Check magic bytes
    if (data[0] === 0x77 && data[1] === 0x4F) return 'woff2';
    if (data[0] === 0x77 && data[1] === 0x4F) return 'woff';
    if (data[0] === 0x00 && data[1] === 0x01 && data[2] === 0x00 && data[3] === 0x00) return 'truetype';
    if (data[0] === 0x4F && data[1] === 0x54 && data[2] === 0x54 && data[3] === 0x4F) return 'opentype';
    return 'truetype';
  }

  /**
   * Get default metrics for a font family
   */
  private getDefaultMetrics(family: string): FontMetrics {
    // Check if it's a standard PDF font
    if (FONT_METRICS_DB[family]) {
      return FONT_METRICS_DB[family];
    }

    // Return Helvetica-like metrics as default
    return {
      family,
      style: 'normal',
      weight: 400,
      unitsPerEm: 1000,
      ascent: 718,
      descent: -207,
      lineGap: 0,
      capHeight: 718,
      xHeight: 523,
      avgCharWidth: 567,
      maxCharWidth: 1277,
      italicAngle: 0,
    };
  }
}

/**
 * Factory function for creating ClientFontEngine
 */
export function createClientFontEngine(): ClientFontEngine {
  return new ClientFontEngine();
}
