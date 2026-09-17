/**
 * Engine Compatibility Analyzer
 *
 * Determines which conversion engines can handle a document
 * and assigns confidence scores based on analysis results.
 */

import type {
  EngineCompatibility,
  EngineCapability,
  ConversionEngineType,
  DocumentFeatures,
  DocumentStatistics,
  SupportedFileType,
  FileCategory,
} from '../types';

interface CompatibilityInput {
  fileType: SupportedFileType;
  fileCategory: FileCategory;
  fileSize: number;
  pageCount: number;
  features: DocumentFeatures;
  statistics: DocumentStatistics;
}

/**
 * Analyze engine compatibility for a document
 */
export function analyzeEngineCompatibility(input: CompatibilityInput): EngineCompatibility {
  const engines: EngineCapability[] = [];
  const reasons: string[] = [];

  // Client Engine — always available, offline, fast
  const clientScore = calculateClientCompatibility(input);
  engines.push({
    type: 'client',
    available: true,
    confidence: clientScore.confidence,
    limitations: clientScore.limitations,
    estimatedQuality: clientScore.quality,
  });
  if (clientScore.confidence > 0.7) {
    reasons.push('Client engine recommended for fast offline conversion');
  }

  // Local Office Engine — high fidelity, requires server
  const localScore = calculateLocalCompatibility(input);
  engines.push({
    type: 'local',
    available: false, // requires server connection
    confidence: localScore.confidence,
    limitations: localScore.limitations,
    estimatedQuality: localScore.quality,
  });
  if (input.features.hasEmbeddedFonts || input.features.hasForms) {
    reasons.push('Local Office Engine recommended for font embedding and forms');
  }

  // Cloud Engine — highest quality, requires API key
  const cloudScore = calculateCloudCompatibility(input);
  engines.push({
    type: 'cloud',
    available: false, // requires API key
    confidence: cloudScore.confidence,
    limitations: cloudScore.limitations,
    estimatedQuality: cloudScore.quality,
  });

  // Enterprise Engine — placeholder
  engines.push({
    type: 'enterprise',
    available: false,
    confidence: 0.5,
    limitations: ['Enterprise engine not yet implemented'],
    estimatedQuality: 'medium',
  });

  // Determine recommended engine
  const recommended = determineRecommended(engines, input);

  return { engines, recommended, reasons };
}

interface ScoreResult {
  confidence: number;
  limitations: string[];
  quality: 'low' | 'medium' | 'high' | 'perfect';
}

function calculateClientCompatibility(input: CompatibilityInput): ScoreResult {
  const limitations: string[] = [];
  let confidence = 0.8;
  let quality: ScoreResult['quality'] = 'high';

  // File size penalty
  if (input.fileSize > 10 * 1024 * 1024) {
    confidence *= 0.7;
    limitations.push('Large file may cause browser performance issues');
  }

  // Encrypted documents
  if (input.features.encrypted) {
    confidence *= 0.3;
    quality = 'low';
    limitations.push('Encrypted documents have limited client support');
  }

  // Scanned documents
  if (input.features.scanned) {
    confidence *= 0.5;
    quality = 'medium';
    limitations.push('OCR required for scanned documents');
  }

  // Forms
  if (input.features.hasForms) {
    confidence *= 0.6;
    limitations.push('Form fields may not convert perfectly');
  }

  // Embedded fonts
  if (input.features.hasEmbeddedFonts) {
    confidence *= 0.7;
    limitations.push('Custom fonts may not render correctly');
  }

  // Complex tables
  if (input.statistics.tableCount > 5) {
    confidence *= 0.8;
    limitations.push('Complex tables may lose formatting');
  }

  // File type bonuses
  if (input.fileCategory === 'pdf') {
    confidence *= 1.1;
  }

  return { confidence: Math.min(confidence, 1), limitations, quality };
}

function calculateLocalCompatibility(input: CompatibilityInput): ScoreResult {
  const limitations: string[] = [];
  let confidence = 0.95;
  let quality: ScoreResult['quality'] = 'perfect';

  // Local Office handles most formats well
  if (input.fileSize > 100 * 1024 * 1024) {
    confidence *= 0.8;
    limitations.push('Very large files may timeout');
  }

  if (input.features.encrypted) {
    confidence *= 0.7;
    limitations.push('Encrypted documents may require password');
  }

  if (input.features.scanned) {
    confidence *= 0.85;
    limitations.push('OCR quality depends on LibreOffice OCR extensions');
  }

  return { confidence: Math.min(confidence, 1), limitations, quality };
}

function calculateCloudCompatibility(input: CompatibilityInput): ScoreResult {
  const limitations: string[] = [];
  let confidence = 0.98;
  let quality: ScoreResult['quality'] = 'perfect';

  // Cloud engines typically handle everything
  if (input.fileSize > 500 * 1024 * 1024) {
    confidence *= 0.9;
    limitations.push('Very large files may have longer processing times');
  }

  if (input.features.encrypted) {
    confidence *= 0.8;
    limitations.push('Password-protected files need password provided');
  }

  limitations.push('Requires internet connection');
  limitations.push('Requires API key configuration');

  return { confidence: Math.min(confidence, 1), limitations, quality };
}

function determineRecommended(
  engines: EngineCapability[],
  input: CompatibilityInput,
): ConversionEngineType {
  // Encrypted → local (password handling)
  if (input.features.encrypted) return 'local';

  // Very large files → cloud
  if (input.fileSize > 50 * 1024 * 1024) return 'cloud';

  // Forms → local
  if (input.features.hasForms) return 'local';

  // For simple documents, prefer client (fast, offline, available)
  const client = engines.find((e) => e.type === 'client');
  if (client && client.confidence >= 0.7) return 'client';

  // Default: highest confidence available
  const sorted = [...engines]
    .filter((e) => e.confidence > 0)
    .sort((a, b) => b.confidence - a.confidence);

  return sorted[0]?.type || 'client';
}
