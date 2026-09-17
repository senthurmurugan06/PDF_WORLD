/**
 * Resource Estimator
 *
 * Estimates resource requirements for document conversion based on complexity analysis.
 */

import type { DocumentAnalysis } from '../analyzers/types';
import type { ResourceEstimate, ComplexityLevel } from './ComplexityTypes';

/**
 * Estimate resource requirements based on document analysis and complexity
 */
export function estimateResources(
  analysis: DocumentAnalysis,
  complexityScore: number,
): ResourceEstimate {
  const memoryMB = estimateMemory(analysis, complexityScore);
  const cpuLevel = estimateCPU(analysis, complexityScore);
  const diskMB = estimateDisk(analysis);
  const networkRequired = estimateNetworkRequired(analysis);
  const estimatedTimeMs = estimateProcessingTime(analysis, complexityScore);

  return {
    memoryMB,
    cpuLevel,
    diskMB,
    networkRequired,
    estimatedTimeMs,
  };
}

/**
 * Estimate memory requirements in MB
 */
function estimateMemory(analysis: DocumentAnalysis, complexityScore: number): number {
  let baseMemory = 64; // Base 64MB for any document

  // Page count contribution
  baseMemory += Math.min(analysis.metadata.pageCount * 0.5, 500);

  // Image contribution
  baseMemory += analysis.statistics.imageCount * 2;

  // File size contribution
  const fileSizeMB = analysis.fileSize / (1024 * 1024);
  baseMemory += Math.min(fileSizeMB * 0.1, 200);

  // Complexity multiplier
  const multiplier = 1 + (complexityScore / 100) * 2;
  baseMemory *= multiplier;

  return Math.round(Math.min(baseMemory, 4096)); // Cap at 4GB
}

/**
 * Estimate CPU level required
 */
function estimateCPU(
  _analysis: DocumentAnalysis,
  complexityScore: number,
): ResourceEstimate['cpuLevel'] {
  if (complexityScore > 80) return 'critical';
  if (complexityScore > 60) return 'high';
  if (complexityScore > 30) return 'medium';
  return 'low';
}

/**
 * Estimate disk space requirements in MB
 */
function estimateDisk(analysis: DocumentAnalysis): number {
  const fileSizeMB = analysis.fileSize / (1024 * 1024);

  // Output is typically 1.5x-3x input size for complex documents
  let outputMultiplier = 1.5;

  if (analysis.features.hasImages) outputMultiplier += 0.3;
  if (analysis.features.hasTables) outputMultiplier += 0.2;
  if (analysis.features.hasEmbeddedFonts) outputMultiplier += 0.2;
  if (analysis.features.hasForms) outputMultiplier += 0.1;

  return Math.round(fileSizeMB * outputMultiplier + 10); // +10MB for temp files
}

/**
 * Estimate if network is required
 */
function estimateNetworkRequired(analysis: DocumentAnalysis): boolean {
  return (
    analysis.features.encrypted ||
    analysis.features.passwordProtected ||
    analysis.features.hasOcrRequired ||
    analysis.fileSize > 50 * 1024 * 1024 // >50MB may need cloud
  );
}

/**
 * Estimate processing time in milliseconds
 */
function estimateProcessingTime(
  analysis: DocumentAnalysis,
  complexityScore: number,
): number {
  let baseTime = 1000; // Base 1 second

  // Page count contribution
  baseTime += analysis.metadata.pageCount * 100;

  // Image processing
  baseTime += analysis.statistics.imageCount * 500;

  // Table processing
  baseTime += analysis.statistics.tableCount * 300;

  // OCR penalty
  if (analysis.features.hasOcrRequired || analysis.features.scanned) {
    baseTime += analysis.metadata.pageCount * 2000;
  }

  // Complexity multiplier
  const multiplier = 1 + (complexityScore / 100) * 3;
  baseTime *= multiplier;

  return Math.round(baseTime);
}

/**
 * Get complexity level from score
 */
export function getComplexityLevel(score: number): ComplexityLevel {
  if (score <= 20) return 'very_simple';
  if (score <= 40) return 'simple';
  if (score <= 60) return 'medium';
  if (score <= 80) return 'complex';
  if (score <= 90) return 'very_complex';
  return 'enterprise';
}
