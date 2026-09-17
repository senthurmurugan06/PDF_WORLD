/**
 * Layout Engine - Interface and Types
 *
 * This engine handles all layout-related operations:
 * - Page dimensions and margins
 * - Object positioning and bounds
 * - Paragraph flow and text layout
 * - Table layout and cell positioning
 * - Image placement and wrapping
 * - Page break calculation
 * - Scaling and coordinate transformation
 *
 * Used by all conversion engines to ensure consistent layout handling.
 */

/**
 * Point/coordinate type
 */
export interface Point {
  readonly x: number;
  readonly y: number;
}

/**
 * Rectangle bounds
 */
export interface Rect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/**
 * Page dimensions
 */
export interface PageDimensions {
  readonly width: number;
  readonly height: number;
  readonly widthPoints: number;
  readonly heightPoints: number;
  readonly orientation: 'portrait' | 'landscape';
}

/**
 * Margin settings
 */
export interface Margins {
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
  readonly left: number;
}

/**
 * Paper sizes
 */
export type PaperSize =
  | 'letter'
  | 'legal'
  | 'tabloid'
  | 'a3'
  | 'a4'
  | 'a5'
  | 'b4'
  | 'b5'
  | 'executive'
  | 'statement';

/**
 * Paper size dimensions
 */
export const PAPER_SIZES: Record<PaperSize, { width: number; height: number }> = {
  letter: { width: 612, height: 792 },
  legal: { width: 612, height: 1008 },
  tabloid: { width: 792, height: 1224 },
  a3: { width: 841.89, height: 1190.55 },
  a4: { width: 595.28, height: 841.89 },
  a5: { width: 419.53, height: 595.28 },
  b4: { width: 708.66, height: 1000.63 },
  b5: { width: 498.89, height: 708.66 },
  executive: { width: 522, height: 756 },
  statement: { width: 396, height: 612 },
};

/**
 * Text alignment options
 */
export type TextAlignment = 'left' | 'right' | 'center' | 'justify';

/**
 * Paragraph layout
 */
export interface ParagraphLayout {
  readonly bounds: Rect;
  readonly alignment: TextAlignment;
  readonly indent: number;
  readonly spacing: ParagraphSpacing;
  readonly lines: readonly LineLayout[];
}

/**
 * Line layout
 */
export interface LineLayout {
  readonly bounds: Rect;
  readonly baseline: number;
  readonly text: string;
  readonly words: readonly WordLayout[];
}

/**
 * Word layout
 */
export interface WordLayout {
  readonly bounds: Rect;
  readonly text: string;
  readonly fontFamily: string;
  readonly fontSize: number;
  readonly fontWeight: number;
  readonly fontStyle: string;
}

/**
 * Paragraph spacing
 */
export interface ParagraphSpacing {
  readonly before: number;
  readonly after: number;
  readonly line: number;
  readonly lineRule: 'auto' | 'exact' | 'atLeast';
}

/**
 * Table layout
 */
export interface TableLayout {
  readonly bounds: Rect;
  readonly rows: readonly TableRowLayout[];
  readonly columnWidths: readonly number[];
  readonly rowHeights: readonly number[];
}

/**
 * Table row layout
 */
export interface TableRowLayout {
  readonly bounds: Rect;
  readonly cells: readonly TableCellLayout[];
  readonly isHeader: boolean;
}

/**
 * Table cell layout
 */
export interface TableCellLayout {
  readonly bounds: Rect;
  readonly content: readonly ParagraphLayout[];
  readonly colspan: number;
  readonly rowspan: number;
  readonly verticalAlign: 'top' | 'middle' | 'bottom';
}

/**
 * Image layout
 */
export interface ImageLayout {
  readonly bounds: Rect;
  readonly originalWidth: number;
  readonly originalHeight: number;
  readonly rotation: number;
  readonly wrappingStyle: 'inline' | 'behindText' | 'inFrontOfText';
  readonly type: 'image' | 'shape' | 'chart';
}

/**
 * Page break
 */
export interface PageBreak {
  readonly pageIndex: number;
  readonly position: number;
  readonly type: 'auto' | 'manual' | 'section';
}

/**
 * Layout Engine Interface
 *
 * Handles all layout-related operations for document conversion.
 * Provides page dimensions, object positioning, text flow,
 * table layout, image placement, and scaling.
 */
export interface LayoutEngine {
  /**
   * Get page dimensions for a paper size
   */
  getPageDimensions(
    paperSize: PaperSize | { width: number; height: number },
    orientation?: 'portrait' | 'landscape',
    margins?: Margins,
  ): PageDimensions;

  /**
   * Calculate text layout for a paragraph
   */
  calculateTextLayout(
    text: string,
    fontFamily: string,
    fontSize: number,
    bounds: Rect,
    options?: {
      alignment?: TextAlignment;
      lineHeight?: number;
      maxWidth?: number;
    },
  ): ParagraphLayout;

  /**
   * Calculate table layout
   */
  calculateTableLayout(
    rows: readonly (readonly string[])[],
    bounds: Rect,
    options?: {
      columnWidths?: readonly number[];
      rowHeights?: readonly number[];
      cellPadding?: number;
    },
  ): TableLayout;

  /**
   * Calculate image layout with aspect ratio preservation
   */
  calculateImageLayout(
    originalWidth: number,
    originalHeight: number,
    bounds: Rect,
    options?: {
      preserveAspectRatio?: boolean;
      fitMode?: 'contain' | 'cover' | 'stretch';
    },
  ): ImageLayout;

  /**
   * Calculate page breaks for content
   */
  calculatePageBreaks(
    contentHeight: number,
    pageHeight: number,
    margins: Margins,
    options?: {
      startNewPage?: boolean;
      keepTogether?: boolean;
      keepWithNext?: boolean;
    },
  ): readonly PageBreak[];

  /**
   * Scale coordinates between coordinate systems
   */
  scalePoint(
    point: Point,
    from: { width: number; height: number },
    to: { width: number; height: number },
  ): Point;

  /**
   * Scale rectangle between coordinate systems
   */
  scaleRect(
    rect: Rect,
    from: { width: number; height: number },
    to: { width: number; height: number },
  ): Rect;

  /**
   * Convert points to pixels
   */
  pointsToPixels(points: number, dpi?: number): number;

  /**
   * Convert pixels to points
   */
  pixelsToPoints(pixels: number, dpi?: number): number;

  /**
   * Convert inches to points
   */
  inchesToPoints(inches: number): number;

  /**
   * Convert points to inches
   */
  pointsToInches(points: number): number;

  /**
   * Convert centimeters to points
   */
  centimetersToPoints(centimeters: number): number;

  /**
   * Convert points to centimeters
   */
  pointsToCentimeters(points: number): number;

  /**
   * Check if a point is inside a rectangle
   */
  pointInRect(point: Point, rect: Rect): boolean;

  /**
   * Check if two rectangles intersect
   */
  rectsIntersect(rect1: Rect, rect2: Rect): boolean;

  /**
   * Get intersection of two rectangles
   */
  getRectIntersection(rect1: Rect, rect2: Rect): Rect | null;

  /**
   * Dispose of layout resources
   */
  dispose(): void;
}

/**
 * Layout Engine factory function
 */
export type LayoutEngineFactory = () => LayoutEngine;
