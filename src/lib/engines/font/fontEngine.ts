/**
 * Font Engine - Interface and Types
 *
 * This engine handles all font-related operations:
 * - Font loading and embedding
 * - Font metrics calculation
 * - Font substitution detection
 * - Glyph width and kerning
 * - Fallback font selection
 *
 * Used by all conversion engines to ensure consistent font handling.
 */

/**
 * Font metrics data
 */
export interface FontMetrics {
  readonly family: string;
  readonly style: 'normal' | 'italic' | 'oblique';
  readonly weight: number;
  readonly unitsPerEm: number;
  readonly ascent: number;
  readonly descent: number;
  readonly lineGap: number;
  readonly capHeight: number;
  readonly xHeight: number;
  readonly avgCharWidth: number;
  readonly maxCharWidth: number;
  readonly italicAngle: number;
}

/**
 * Glyph metrics data
 */
export interface GlyphMetrics {
  readonly charCode: number;
  readonly width: number;
  readonly height: number;
  readonly bearingX: number;
  readonly bearingY: number;
  readonly advance: number;
}

/**
 * Font substitution result
 */
export interface FontSubstitution {
  readonly originalFont: string;
  readonly substitutedFont: string;
  readonly similarity: number;
  readonly isExactMatch: boolean;
  readonly warnings: readonly string[];
}

/**
 * Kerning pair
 */
export interface KerningPair {
  readonly left: string;
  readonly right: string;
  readonly kerningValue: number;
}

/**
 * Font loading options
 */
export interface FontLoadingOptions {
  readonly family: string;
  readonly weight?: number;
  readonly style?: 'normal' | 'italic' | 'oblique';
  readonly subset?: string;
}

/**
 * Embedded font data
 */
export interface EmbeddedFont {
  readonly family: string;
  readonly data: Uint8Array;
  readonly format: 'truetype' | 'opentype' | 'woff' | 'woff2';
  readonly metrics: FontMetrics;
}

/**
 * Font Engine Interface
 *
 * Handles all font-related operations for document conversion.
 * Provides font loading, metrics calculation, substitution detection,
 * and embedding capabilities.
 */
export interface FontEngine {
  /**
   * Initialize the font engine
   */
  initialize(): Promise<void>;

  /**
   * Load a font from file or URL
   */
  loadFont(source: string | ArrayBuffer | Uint8Array): Promise<EmbeddedFont>;

  /**
   * Get font metrics for a loaded font
   */
  getMetrics(family: string, weight?: number, style?: string): FontMetrics | null;

  /**
   * Get glyph metrics for a specific character
   */
  getGlyphMetrics(
    family: string,
    charCode: number,
    weight?: number,
    style?: string,
  ): GlyphMetrics | null;

  /**
   * Find the best substitute font for a given font
   */
  findSubstitute(
    originalFont: string,
    availableFonts?: readonly string[],
  ): FontSubstitution;

  /**
   * Get kerning between two characters
   */
  getKerning(
    family: string,
    left: string,
    right: string,
    weight?: number,
    style?: string,
  ): number;

  /**
   * Measure text width
   */
  measureTextWidth(
    text: string,
    family: string,
    fontSize: number,
    weight?: number,
    style?: string,
  ): number;

  /**
   * Get line height for a font
   */
  getLineHeight(
    family: string,
    fontSize: number,
    weight?: number,
    style?: string,
    lineSpacing?: number,
  ): number;

  /**
   * Check if a font is loaded
   */
  isFontLoaded(family: string): boolean;

  /**
   * Get all loaded fonts
   */
  getLoadedFonts(): readonly string[];

  /**
   * Dispose of font resources
   */
  dispose(): void;
}

/**
 * Font Engine factory function
 */
export type FontEngineFactory = () => FontEngine;
