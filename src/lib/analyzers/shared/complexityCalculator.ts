/**
 * Complexity Calculator
 *
 * Calculates document complexity based on multiple factors.
 */

import type { ComplexityAnalysis, ComplexityFactor, DocumentFeatures } from '../types';

interface ComplexityInput {
  pageCount: number;
  wordCount: number;
  imageCount: number;
  tableCount: number;
  chartCount: number;
  formFieldCount: number;
  hyperlinkCount: number;
  features: DocumentFeatures;
  languageConfidence: number;
  pageSize?: { width: number; height: number };
}

/**
 * Calculate complexity score and breakdown
 */
export function calculateComplexity(input: ComplexityInput): ComplexityAnalysis {
  const factors: ComplexityFactor[] = [];

  // 1. Page count factor (0-20)
  const pageScore = Math.min(input.pageCount / 50, 1) * 20;
  factors.push({
    name: 'Page Count',
    weight: 0.15,
    score: pageScore,
    description: `${input.pageCount} pages`,
  });

  // 2. Word count factor (0-15)
  const wordScore = Math.min(input.wordCount / 10000, 1) * 15;
  factors.push({
    name: 'Content Volume',
    weight: 0.12,
    score: wordScore,
    description: `${input.wordCount.toLocaleString()} words`,
  });

  // 3. Image complexity (0-15)
  const imageScore = Math.min(input.imageCount / 20, 1) * 15;
  factors.push({
    name: 'Image Complexity',
    weight: 0.12,
    score: imageScore,
    description: `${input.imageCount} images`,
  });

  // 4. Table complexity (0-15)
  const tableScore = Math.min(input.tableCount / 10, 1) * 15;
  factors.push({
    name: 'Table Complexity',
    weight: 0.12,
    score: tableScore,
    description: `${input.tableCount} tables`,
  });

  // 5. Form fields (0-10)
  const formScore = Math.min(input.formFieldCount / 20, 1) * 10;
  factors.push({
    name: 'Form Complexity',
    weight: 0.1,
    score: formScore,
    description: `${input.formFieldCount} form fields`,
  });

  // 6. Feature diversity (0-15)
  const featureCount = [
    input.features.hasImages,
    input.features.hasTables,
    input.features.hasCharts,
    input.features.hasForms,
    input.features.hasHyperlinks,
    input.features.hasHeaders,
    input.features.hasFooters,
    input.features.hasWatermarks,
    input.features.hasBookmarks,
    input.features.hasComments,
    input.features.hasEmbeddedFonts,
    input.features.hasDigitalSignature,
  ].filter(Boolean).length;
  const featureScore = (featureCount / 12) * 15;
  factors.push({
    name: 'Feature Diversity',
    weight: 0.12,
    score: featureScore,
    description: `${featureCount} distinct features detected`,
  });

  // 7. Security complexity (0-10)
  const securityScore = (
    (input.features.encrypted ? 4 : 0) +
    (input.features.hasDigitalSignature ? 3 : 0) +
    (input.features.hasForms ? 3 : 0)
  );
  factors.push({
    name: 'Security Complexity',
    weight: 0.08,
    score: securityScore,
    description: input.features.encrypted ? 'Encrypted document' : 'No encryption',
  });

  // 8. Scanned document penalty (0-10)
  const scanScore = input.features.scanned ? 10 : 0;
  if (input.features.scanned) {
    factors.push({
      name: 'Scanned Document',
      weight: 0.08,
      score: scanScore,
      description: 'Requires OCR for text extraction',
    });
  }

  // 9. Language confidence penalty (0-8)
  const langScore = (1 - input.languageConfidence) * 8;
  factors.push({
    name: 'Language Ambiguity',
    weight: 0.06,
    score: langScore,
    description: `Language confidence: ${(input.languageConfidence * 100).toFixed(0)}%`,
  });

  // Calculate total (each factor's max contribution is its maxScore * weight)
  const maxPossibleScore =
    20 * 0.15 + 15 * 0.12 + 15 * 0.12 + 15 * 0.12 + 10 * 0.1 +
    15 * 0.12 + 10 * 0.08 + 10 * 0.08 + 8 * 0.06;
  const weightedSum = factors.reduce((sum, f) => sum + f.score * f.weight, 0);
  const rawScore = maxPossibleScore > 0
    ? (weightedSum / maxPossibleScore) * 100
    : 0;
  const score = Math.round(Math.min(Math.max(rawScore, 0), 100));

  // Determine level
  let level: ComplexityAnalysis['level'];
  if (score < 15) level = 'trivial';
  else if (score < 35) level = 'simple';
  else if (score < 60) level = 'moderate';
  else if (score < 80) level = 'complex';
  else level = 'highly_complex';

  return { score, level, factors };
}

/**
 * Create a minimal complexity analysis from basic info
 */
export function createMinimalComplexity(
  pageCount: number,
  hasImages: boolean,
): ComplexityAnalysis {
  return calculateComplexity({
    pageCount,
    wordCount: 0,
    imageCount: hasImages ? pageCount : 0,
    tableCount: 0,
    chartCount: 0,
    formFieldCount: 0,
    hyperlinkCount: 0,
    features: {
      scanned: false, encrypted: false, passwordProtected: false,
      hasDigitalSignature: false, hasForms: false, hasOcrRequired: false,
      hasEmbeddedFonts: false, hasImages: hasImages, hasTables: false,
      hasCharts: false, hasShapes: false, hasHyperlinks: false,
      hasHeaders: false, hasFooters: false, hasWatermarks: false,
      hasQrCodes: false, hasBarcodes: false, hasComments: false,
      hasBookmarks: false, hasAttachments: false, hasLogos: false,
    },
    languageConfidence: 0,
  });
}
