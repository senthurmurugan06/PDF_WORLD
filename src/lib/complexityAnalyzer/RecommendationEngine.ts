/**
 * Recommendation Engine
 *
 * Recommends conversion engine based on complexity analysis.
 */

import type { DocumentAnalysis, ConversionEngineType } from '../analyzers/types';
import type { ComplexityLevel, ComplexityConfig } from './ComplexityTypes';
import { DEFAULT_ENGINE_MAP } from './ComplexityTypes';

/**
 * Recommend conversion engine based on complexity level and document features
 */
export function recommendEngine(
  analysis: DocumentAnalysis,
  complexityLevel: ComplexityLevel,
  _complexityScore: number,
  config?: Partial<ComplexityConfig>,
): ConversionEngineType {
  // Check for explicit overrides
  if (config?.engineOverrides?.[complexityLevel]) {
    return config.engineOverrides[complexityLevel]!;
  }

  // Check for feature-based overrides (these take priority)
  const featureOverride = getFeatureBasedRecommendation(analysis);
  if (featureOverride) {
    return featureOverride;
  }

  // Default mapping from complexity level
  return DEFAULT_ENGINE_MAP[complexityLevel];
}

/**
 * Get feature-based engine recommendation
 */
function getFeatureBasedRecommendation(
  analysis: DocumentAnalysis,
): ConversionEngineType | null {
  // Encrypted documents → Local (password handling)
  if (analysis.features.passwordProtected || analysis.features.encrypted) {
    return 'local';
  }

  // OCR required → Local (LibreOffice OCR extensions)
  if (analysis.features.hasOcrRequired || analysis.features.scanned) {
    return 'local';
  }

  // Very large files → Cloud
  if (analysis.fileSize > 100 * 1024 * 1024) {
    return 'cloud';
  }

  // Complex forms → Local
  if (analysis.features.hasForms && analysis.statistics.formFieldCount > 20) {
    return 'local';
  }

  // Digital signatures → Local (preservation)
  if (analysis.features.hasDigitalSignature) {
    return 'local';
  }

  // No feature override needed
  return null;
}

/**
 * Generate reasoning for engine recommendation
 */
export function generateEngineReasoning(
  analysis: DocumentAnalysis,
  complexityLevel: ComplexityLevel,
  recommendedEngine: ConversionEngineType,
): string {
  const reasons: string[] = [];

  // Complexity-based reasoning
  reasons.push(`Complexity level: ${complexityLevel}`);

  // Feature-based reasoning
  if (analysis.features.passwordProtected) {
    reasons.push('Password protection requires local decryption');
  }
  if (analysis.features.scanned || analysis.features.hasOcrRequired) {
    reasons.push('Scanned content requires OCR processing');
  }
  if (analysis.fileSize > 100 * 1024 * 1024) {
    reasons.push('Large file size benefits from cloud processing');
  }
  if (analysis.features.hasDigitalSignature) {
    reasons.push('Digital signature requires careful preservation');
  }
  if (analysis.features.hasForms) {
    reasons.push('Interactive forms need local rendering');
  }

  // Engine-specific reasoning
  switch (recommendedEngine) {
    case 'client':
      reasons.push('Client engine recommended for fast offline conversion');
      break;
    case 'local':
      reasons.push('Local engine provides high-fidelity conversion');
      break;
    case 'cloud':
      reasons.push('Cloud engine handles complex documents at scale');
      break;
    case 'enterprise':
      reasons.push('Enterprise engine for mission-critical documents');
      break;
  }

  return reasons.join('. ') + '.';
}
