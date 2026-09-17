/**
 * Client Layout Engine - Browser-based Layout Implementation
 *
 * This engine handles all layout-related operations in the browser.
 * It provides page dimensions, object positioning, text flow,
 * table layout, image placement, and scaling.
 */

import type {
  LayoutEngine,
  PageDimensions,
  Margins,
  PaperSize,
  Point,
  Rect,
  TextAlignment,
  ParagraphLayout,
  LineLayout,
  TableLayout,
  TableRowLayout,
  TableCellLayout,
  ImageLayout,
  PageBreak,
} from './layoutEngine';

import { PAPER_SIZES } from './layoutEngine';

/**
 * Client Layout Engine implementation
 *
 * Provides layout operations in browser environment.
 */
export class ClientLayoutEngine implements LayoutEngine {
  private dpi: number = 96; // Standard screen DPI

  /**
   * Get page dimensions for a paper size
   */
  getPageDimensions(
    paperSize: PaperSize | { width: number; height: number },
    orientation: 'portrait' | 'landscape' = 'portrait',
    _margins?: Margins,
  ): PageDimensions {
    let width: number;
    let height: number;

    if (typeof paperSize === 'string') {
      const size = PAPER_SIZES[paperSize];
      width = size.width;
      height = size.height;
    } else {
      width = paperSize.width;
      height = paperSize.height;
    }

    // Handle orientation
    if (orientation === 'landscape' && width < height) {
      [width, height] = [height, width];
    }

    return {
      width,
      height,
      widthPoints: width,
      heightPoints: height,
      orientation,
    };
  }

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
  ): ParagraphLayout {
    const alignment = options?.alignment || 'left';
    const lineHeight = options?.lineHeight || fontSize * 1.2;
    const maxWidth = options?.maxWidth || bounds.width;

    // Simple word wrapping
    const words = text.split(/\s+/);
    const lines: LineLayout[] = [];
    let currentLine = '';
    let currentY = bounds.y;

    for (const word of words) {
      const testLine = currentLine ? `${currentLine} ${word}` : word;
      const testWidth = this.estimateTextWidth(testLine, fontFamily, fontSize);

      if (testWidth > maxWidth && currentLine) {
        // Start new line
        lines.push(this.createLineLayout(currentLine, fontFamily, fontSize, bounds.x, currentY, maxWidth, alignment));
        currentLine = word;
        currentY += lineHeight;
      } else {
        currentLine = testLine;
      }
    }

    // Add last line
    if (currentLine) {
      lines.push(this.createLineLayout(currentLine, fontFamily, fontSize, bounds.x, currentY, maxWidth, alignment));
    }

    // Calculate total height
    const totalHeight = lines.length * lineHeight;

    return {
      bounds: {
        x: bounds.x,
        y: bounds.y,
        width: maxWidth,
        height: totalHeight,
      },
      alignment,
      indent: 0,
      spacing: {
        before: 0,
        after: 0,
        line: lineHeight,
        lineRule: 'auto',
      },
      lines,
    };
  }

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
  ): TableLayout {
    const cellPadding = options?.cellPadding || 5;
    const columnCount = Math.max(...rows.map((r) => r.length));

    // Calculate column widths
    let columnWidths: number[];
    if (options?.columnWidths) {
      columnWidths = [...options.columnWidths];
    } else {
      const totalWidth = bounds.width;
      columnWidths = Array(columnCount).fill(totalWidth / columnCount);
    }

    // Calculate row heights
    let rowHeights: number[];
    if (options?.rowHeights) {
      rowHeights = [...options.rowHeights];
    } else {
      rowHeights = rows.map(() => 30); // Default row height
    }

    // Build table layout
    const tableRows: TableRowLayout[] = [];
    let currentY = bounds.y;

    for (let rowIndex = 0; rowIndex < rows.length; rowIndex++) {
      const row = rows[rowIndex];
      const rowHeight = rowHeights[rowIndex] || 30;
      const cells: TableCellLayout[] = [];
      let currentX = bounds.x;

      for (let colIndex = 0; colIndex < columnCount; colIndex++) {
        const cellWidth = columnWidths[colIndex] || 100;
        const cellText = row[colIndex] || '';

        cells.push({
          bounds: {
            x: currentX,
            y: currentY,
            width: cellWidth,
            height: rowHeight,
          },
          content: [{
            bounds: {
              x: currentX + cellPadding,
              y: currentY + cellPadding,
              width: cellWidth - cellPadding * 2,
              height: rowHeight - cellPadding * 2,
            },
            alignment: 'left',
            indent: 0,
            spacing: { before: 0, after: 0, line: 14, lineRule: 'auto' },
            lines: [{
              bounds: {
                x: currentX + cellPadding,
                y: currentY + cellPadding,
                width: cellWidth - cellPadding * 2,
                height: 14,
              },
              baseline: currentY + cellPadding + 10,
              text: cellText,
              words: [{
                bounds: {
                  x: currentX + cellPadding,
                  y: currentY + cellPadding,
                  width: this.estimateTextWidth(cellText, 'Helvetica', 10),
                  height: 14,
                },
                text: cellText,
                fontFamily: 'Helvetica',
                fontSize: 10,
                fontWeight: 400,
                fontStyle: 'normal',
              }],
            }],
          }],
          colspan: 1,
          rowspan: 1,
          verticalAlign: 'middle',
        });

        currentX += cellWidth;
      }

      tableRows.push({
        bounds: {
          x: bounds.x,
          y: currentY,
          width: bounds.width,
          height: rowHeight,
        },
        cells,
        isHeader: rowIndex === 0,
      });

      currentY += rowHeight;
    }

    return {
      bounds: {
        x: bounds.x,
        y: bounds.y,
        width: bounds.width,
        height: currentY - bounds.y,
      },
      rows: tableRows,
      columnWidths,
      rowHeights,
    };
  }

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
  ): ImageLayout {
    const preserveAspectRatio = options?.preserveAspectRatio ?? true;
    const fitMode = options?.fitMode || 'contain';

    let width = bounds.width;
    let height = bounds.height;

    if (preserveAspectRatio && fitMode !== 'stretch') {
      const aspectRatio = originalWidth / originalHeight;

      if (fitMode === 'contain') {
        if (width / height > aspectRatio) {
          width = height * aspectRatio;
        } else {
          height = width / aspectRatio;
        }
      } else if (fitMode === 'cover') {
        if (width / height < aspectRatio) {
          width = height * aspectRatio;
        } else {
          height = width / aspectRatio;
        }
      }
    }

    return {
      bounds: {
        x: bounds.x,
        y: bounds.y,
        width,
        height,
      },
      originalWidth,
      originalHeight,
      rotation: 0,
      wrappingStyle: 'inline',
      type: 'image',
    };
  }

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
  ): readonly PageBreak[] {
    const breaks: PageBreak[] = [];
    const usableHeight = pageHeight - margins.top - margins.bottom;
    let currentY = 0;
    let pageIndex = 0;

    while (currentY + contentHeight > (pageIndex + 1) * usableHeight) {
      const breakPosition = (pageIndex + 1) * usableHeight - currentY;

      if (breakPosition > 0 && breakPosition < contentHeight) {
        breaks.push({
          pageIndex,
          position: breakPosition,
          type: options?.startNewPage ? 'manual' : 'auto',
        });
      }

      pageIndex++;
    }

    return breaks;
  }

  /**
   * Scale coordinates between coordinate systems
   */
  scalePoint(
    point: Point,
    from: { width: number; height: number },
    to: { width: number; height: number },
  ): Point {
    const scaleX = to.width / from.width;
    const scaleY = to.height / from.height;

    return {
      x: point.x * scaleX,
      y: point.y * scaleY,
    };
  }

  /**
   * Scale rectangle between coordinate systems
   */
  scaleRect(
    rect: Rect,
    from: { width: number; height: number },
    to: { width: number; height: number },
  ): Rect {
    const scaleX = to.width / from.width;
    const scaleY = to.height / from.height;

    return {
      x: rect.x * scaleX,
      y: rect.y * scaleY,
      width: rect.width * scaleX,
      height: rect.height * scaleY,
    };
  }

  /**
   * Convert points to pixels
   */
  pointsToPixels(points: number, dpi: number = this.dpi): number {
    return (points / 72) * dpi;
  }

  /**
   * Convert pixels to points
   */
  pixelsToPoints(pixels: number, dpi: number = this.dpi): number {
    return (pixels / dpi) * 72;
  }

  /**
   * Convert inches to points
   */
  inchesToPoints(inches: number): number {
    return inches * 72;
  }

  /**
   * Convert points to inches
   */
  pointsToInches(points: number): number {
    return points / 72;
  }

  /**
   * Convert centimeters to points
   */
  centimetersToPoints(centimeters: number): number {
    return (centimeters / 2.54) * 72;
  }

  /**
   * Convert points to centimeters
   */
  pointsToCentimeters(points: number): number {
    return (points / 72) * 2.54;
  }

  /**
   * Check if a point is inside a rectangle
   */
  pointInRect(point: Point, rect: Rect): boolean {
    return (
      point.x >= rect.x &&
      point.x <= rect.x + rect.width &&
      point.y >= rect.y &&
      point.y <= rect.y + rect.height
    );
  }

  /**
   * Check if two rectangles intersect
   */
  rectsIntersect(rect1: Rect, rect2: Rect): boolean {
    return !(
      rect1.x + rect1.width < rect2.x ||
      rect2.x + rect2.width < rect1.x ||
      rect1.y + rect1.height < rect2.y ||
      rect2.y + rect2.height < rect1.y
    );
  }

  /**
   * Get intersection of two rectangles
   */
  getRectIntersection(rect1: Rect, rect2: Rect): Rect | null {
    if (!this.rectsIntersect(rect1, rect2)) return null;

    const x = Math.max(rect1.x, rect2.x);
    const y = Math.max(rect1.y, rect2.y);
    const width = Math.min(rect1.x + rect1.width, rect2.x + rect2.width) - x;
    const height = Math.min(rect1.y + rect1.height, rect2.y + rect2.height) - y;

    return { x, y, width, height };
  }

  /**
   * Dispose of layout resources
   */
  dispose(): void {
    // Nothing to dispose
  }

  /**
   * Create a line layout
   */
  private createLineLayout(
    text: string,
    fontFamily: string,
    fontSize: number,
    x: number,
    y: number,
    maxWidth: number,
    alignment: TextAlignment,
  ): LineLayout {
    const textWidth = this.estimateTextWidth(text, fontFamily, fontSize);

    // Calculate x position based on alignment
    let xPos = x;
    if (alignment === 'center') {
      xPos = x + (maxWidth - textWidth) / 2;
    } else if (alignment === 'right') {
      xPos = x + maxWidth - textWidth;
    }

    return {
      bounds: {
        x: xPos,
        y,
        width: textWidth,
        height: fontSize * 1.2,
      },
      baseline: y + fontSize,
      text,
      words: [{
        bounds: {
          x: xPos,
          y,
          width: textWidth,
          height: fontSize * 1.2,
        },
        text,
        fontFamily,
        fontSize,
        fontWeight: 400,
        fontStyle: 'normal',
      }],
    };
  }

  /**
   * Estimate text width (simplified)
   */
  private estimateTextWidth(text: string, _fontFamily: string, fontSize: number): number {
    // Simplified width estimation
    const avgCharWidth = fontSize * 0.6;
    return text.length * avgCharWidth;
  }
}

/**
 * Factory function for creating ClientLayoutEngine
 */
export function createClientLayoutEngine(): ClientLayoutEngine {
  return new ClientLayoutEngine();
}
