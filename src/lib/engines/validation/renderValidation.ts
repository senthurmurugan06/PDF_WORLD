/**
 * Render Validation Engine - Interface and Types
 *
 * This engine validates conversion quality by comparing output against source.
 * It measures layout similarity, font metrics, object positions, and generates
 * a similarity score to ensure output fidelity.
 *
 * Used after conversion to detect and report quality issues.
 */

/**
 * Validation comparison result
 */
export interface ValidationComparisonResult {
  readonly similarityScore: number;
  readonly pageCountMatch: boolean;
  readonly sourcePageCount: number;
  readonly outputPageCount: number;
  readonly marginsSimilarity: number;
  readonly fontMetricsSimilarity: number;
  readonly objectPositionSimilarity: number;
  readonly tablePositionSimilarity: number;
  readonly imagePositionSimilarity: number;
  readonly chartPositionSimilarity: number;
  readonly headerFooterSimilarity: number;
  readonly lineWrappingSimilarity: number;
  readonly paragraphSpacingSimilarity: number;
}

/**
 * Page comparison data
 */
export interface PageComparisonData {
  readonly pageIndex: number;
  readonly dimensions: { width: number; height: number };
  readonly marginAccuracy: MarginAccuracy;
  readonly objectPositions: readonly ObjectPosition[];
  readonly textContent: TextComparisonData;
  readonly fontMetrics: readonly FontComparisonData[];
}

/**
 * Margin accuracy
 */
export interface MarginAccuracy {
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
  readonly left: number;
  readonly averageAccuracy: number;
}

/**
 * Object position comparison
 */
export interface ObjectPosition {
  readonly type: 'text' | 'image' | 'table' | 'chart' | 'shape' | 'header' | 'footer';
  readonly sourcePosition: { x: number; y: number; width: number; height: number };
  readonly outputPosition: { x: number; y: number; width: number; height: number };
  readonly positionAccuracy: number;
  readonly sizeAccuracy: number;
}

/**
 * Text comparison data
 */
export interface TextComparisonData {
  readonly totalCharacters: number;
  readonly matchedCharacters: number;
  readonly characterAccuracy: number;
  readonly lineCount: number;
  readonly lineWrappingAccuracy: number;
}

/**
 * Font comparison data
 */
export interface FontComparisonData {
  readonly fontFamily: string;
  readonly fontSize: number;
  readonly fontWeight: number;
  readonly fontStyle: string;
  readonly isMatch: boolean;
  readonly substitutionUsed: boolean;
  readonly substitutedWith?: string;
}

/**
 * Validation report
 */
export interface ValidationReport {
  readonly timestamp: Date;
  readonly sourceFile: string;
  readonly outputFormat: string;
  readonly overallScore: number;
  readonly pages: readonly PageComparisonData[];
  readonly issues: readonly ValidationIssue[];
  readonly recommendations: readonly string[];
}

/**
 * Validation issue
 */
export interface ValidationIssue {
  readonly severity: 'error' | 'warning' | 'info';
  readonly code: string;
  readonly message: string;
  readonly pageNumber?: number;
  readonly details?: string;
}

/**
 * Validation options
 */
export interface ValidationOptions {
  readonly checkMargins?: boolean;
  readonly checkFonts?: boolean;
  readonly checkObjectPositions?: boolean;
  readonly checkTextContent?: boolean;
  readonly checkTables?: boolean;
  readonly checkImages?: boolean;
  readonly checkCharts?: boolean;
  readonly checkHeaders?: boolean;
  readonly checkFooters?: boolean;
  readonly tolerance?: number;
}

/**
 * Render Validation Engine Interface
 *
 * Validates conversion quality by comparing output against source.
 * Provides detailed comparison metrics and similarity scoring.
 */
export interface RenderValidationEngine {
  /**
   * Validate a conversion result
   */
  validate(
    sourceFile: File,
    outputBlob: Blob,
    sourceFormat: string,
    outputFormat: string,
    options?: ValidationOptions,
  ): Promise<ValidationReport>;

  /**
   * Compare page dimensions
   */
  comparePageDimensions(
    source: { width: number; height: number },
    output: { width: number; height: number },
  ): number;

  /**
   * Compare margin accuracy
   */
  compareMargins(
    source: { top: number; right: number; bottom: number; left: number },
    output: { top: number; right: number; bottom: number; left: number },
  ): MarginAccuracy;

  /**
   * Compare object positions
   */
  compareObjectPositions(
    sourceObjects: readonly ObjectPosition[],
    outputObjects: readonly ObjectPosition[],
    tolerance?: number,
  ): readonly ObjectPosition[];

  /**
   * Compare text content
   */
  compareTextContent(
    sourceText: string,
    outputText: string,
  ): TextComparisonData;

  /**
   * Compare font metrics
   */
  compareFontMetrics(
    sourceFonts: readonly FontComparisonData[],
    outputFonts: readonly FontComparisonData[],
  ): number;

  /**
   * Generate similarity score
   */
  generateSimilarityScore(
    comparisons: Partial<ValidationComparisonResult>,
  ): number;

  /**
   * Generate recommendations
   */
  generateRecommendations(
    report: ValidationReport,
  ): readonly string[];

  /**
   * Dispose of validation resources
   */
  dispose(): void;
}

/**
 * Render Validation Engine factory function
 */
export type RenderValidationEngineFactory = () => RenderValidationEngine;
