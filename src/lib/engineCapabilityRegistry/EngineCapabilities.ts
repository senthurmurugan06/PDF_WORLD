/**
 * Engine Capabilities
 *
 * Predefined capability configurations for known engine types.
 * Engines can use these as templates or extend them.
 */

import type {
  EngineCapabilities,
} from './RegistryTypes';

// ── Client Engine Capabilities ──────────────────────────────────

export const CLIENT_ENGINE_CAPABILITIES: EngineCapabilities = {
  supportedFormats: ['pdf', 'jpg', 'jpeg', 'png', 'webp', 'bmp', 'svg'],
  supportedOperations: [
    'merge_pdf', 'split_pdf', 'compress_pdf', 'rotate',
    'extract_pages', 'watermark', 'forms',
  ],
  supportedLanguages: ['en'],
  capabilityCategories: ['pdf_editing', 'validation'],
  maximumFileSize: 50 * 1024 * 1024, // 50MB
  maximumPages: 500,
  supportsOCR: false,
  supportsTables: true,
  supportsCharts: false,
  supportsPivotTables: false,
  supportsSmartArt: false,
  supportsForms: true,
  supportsAnnotations: true,
  supportsBookmarks: true,
  supportsHeaders: false,
  supportsFooters: false,
  supportsDigitalSignatures: false,
  supportsPasswordProtectedFiles: false,
  supportsEmbeddedFonts: true,
  supportsHyperlinks: true,
  supportsMetadata: true,
  supportsImages: true,
  supportsVectorGraphics: true,
  supportsTransparentImages: true,
  supportsBatchProcessing: false,
  supportsStreaming: false,
  supportsAsync: false,
  supportsRealtimeProgress: false,
  offlineCapable: true,
  requiresInternet: false,
  requiresLicense: false,
};

// ── Local Office Engine Capabilities ────────────────────────────

export const LOCAL_OFFICE_CAPABILITIES: EngineCapabilities = {
  supportedFormats: [
    'pdf', 'doc', 'docx', 'ppt', 'pptx', 'xls', 'xlsx',
    'csv', 'txt', 'rtf', 'html', 'htm', 'md', 'markdown',
  ],
  supportedOperations: [
    'word_to_pdf', 'excel_to_pdf', 'powerpoint_to_pdf',
    'pdf_to_word', 'pdf_to_excel', 'pdf_to_powerpoint',
    'html_to_pdf', 'pdf_to_html', 'markdown',
    'merge_pdf', 'split_pdf', 'compress_pdf', 'repair_pdf',
    'ocr', 'forms', 'metadata_edit', 'batch_process',
  ],
  supportedLanguages: ['en', 'es', 'fr', 'de', 'it', 'pt', 'nl', 'ru', 'zh', 'ja', 'ko', 'ar'],
  capabilityCategories: [
    'document_conversion', 'office_rendering', 'pdf_editing',
    'ocr', 'validation', 'metadata_processing',
  ],
  maximumFileSize: 200 * 1024 * 1024, // 200MB
  maximumPages: 1000,
  supportsOCR: true,
  supportsTables: true,
  supportsCharts: true,
  supportsPivotTables: true,
  supportsSmartArt: true,
  supportsForms: true,
  supportsAnnotations: true,
  supportsBookmarks: true,
  supportsHeaders: true,
  supportsFooters: true,
  supportsDigitalSignatures: true,
  supportsPasswordProtectedFiles: true,
  supportsEmbeddedFonts: true,
  supportsHyperlinks: true,
  supportsMetadata: true,
  supportsImages: true,
  supportsVectorGraphics: true,
  supportsTransparentImages: true,
  supportsBatchProcessing: true,
  supportsStreaming: false,
  supportsAsync: true,
  supportsRealtimeProgress: false,
  offlineCapable: true,
  requiresInternet: false,
  requiresLicense: true,
};

// ── Cloud Office Engine Capabilities ────────────────────────────

export const CLOUD_OFFICE_CAPABILITIES: EngineCapabilities = {
  supportedFormats: [
    'pdf', 'doc', 'docx', 'ppt', 'pptx', 'xls', 'xlsx',
    'csv', 'txt', 'rtf', 'html', 'htm', 'md', 'markdown',
    'jpg', 'jpeg', 'png', 'webp', 'bmp', 'tiff', 'svg',
  ],
  supportedOperations: [
    'word_to_pdf', 'excel_to_pdf', 'powerpoint_to_pdf',
    'pdf_to_word', 'pdf_to_excel', 'pdf_to_powerpoint',
    'html_to_pdf', 'pdf_to_html', 'markdown',
    'merge_pdf', 'split_pdf', 'compress_pdf', 'repair_pdf',
    'ocr', 'forms', 'metadata_edit', 'batch_process',
    'protect_pdf', 'unlock_pdf', 'sign_pdf', 'compare_pdf',
    'translate_pdf', 'ai_chat',
  ],
  supportedLanguages: ['en', 'es', 'fr', 'de', 'it', 'pt', 'nl', 'ru', 'zh', 'ja', 'ko', 'ar'],
  capabilityCategories: [
    'document_conversion', 'office_rendering', 'pdf_editing',
    'ocr', 'ai_processing', 'security', 'comparison',
    'validation', 'metadata_processing',
  ],
  maximumFileSize: 500 * 1024 * 1024, // 500MB
  maximumPages: 5000,
  supportsOCR: true,
  supportsTables: true,
  supportsCharts: true,
  supportsPivotTables: true,
  supportsSmartArt: true,
  supportsForms: true,
  supportsAnnotations: true,
  supportsBookmarks: true,
  supportsHeaders: true,
  supportsFooters: true,
  supportsDigitalSignatures: true,
  supportsPasswordProtectedFiles: true,
  supportsEmbeddedFonts: true,
  supportsHyperlinks: true,
  supportsMetadata: true,
  supportsImages: true,
  supportsVectorGraphics: true,
  supportsTransparentImages: true,
  supportsBatchProcessing: true,
  supportsStreaming: true,
  supportsAsync: true,
  supportsRealtimeProgress: true,
  offlineCapable: false,
  requiresInternet: true,
  requiresLicense: true,
};

// ── Enterprise Engine Capabilities ──────────────────────────────

export const ENTERPRISE_ENGINE_CAPABILITIES: EngineCapabilities = {
  supportedFormats: [
    'pdf', 'doc', 'docx', 'ppt', 'pptx', 'xls', 'xlsx',
    'csv', 'txt', 'rtf', 'html', 'htm', 'md', 'markdown',
    'jpg', 'jpeg', 'png', 'webp', 'bmp', 'tiff', 'svg',
    'json', 'xml',
  ],
  supportedOperations: [
    'word_to_pdf', 'excel_to_pdf', 'powerpoint_to_pdf',
    'pdf_to_word', 'pdf_to_excel', 'pdf_to_powerpoint',
    'html_to_pdf', 'pdf_to_html', 'markdown',
    'merge_pdf', 'split_pdf', 'compress_pdf', 'repair_pdf',
    'ocr', 'forms', 'metadata_edit', 'batch_process',
    'protect_pdf', 'unlock_pdf', 'sign_pdf', 'compare_pdf',
    'translate_pdf', 'ai_chat', 'image_to_pdf', 'pdf_to_image',
    'organize_pdf', 'extract_pages', 'watermark', 'rotate',
  ],
  supportedLanguages: ['en', 'es', 'fr', 'de', 'it', 'pt', 'nl', 'ru', 'zh', 'ja', 'ko', 'ar'],
  capabilityCategories: [
    'document_conversion', 'office_rendering', 'pdf_editing',
    'ocr', 'ai_processing', 'image_processing', 'security',
    'comparison', 'validation', 'metadata_processing',
  ],
  maximumFileSize: 2 * 1024 * 1024 * 1024, // 2GB
  maximumPages: 10000,
  supportsOCR: true,
  supportsTables: true,
  supportsCharts: true,
  supportsPivotTables: true,
  supportsSmartArt: true,
  supportsForms: true,
  supportsAnnotations: true,
  supportsBookmarks: true,
  supportsHeaders: true,
  supportsFooters: true,
  supportsDigitalSignatures: true,
  supportsPasswordProtectedFiles: true,
  supportsEmbeddedFonts: true,
  supportsHyperlinks: true,
  supportsMetadata: true,
  supportsImages: true,
  supportsVectorGraphics: true,
  supportsTransparentImages: true,
  supportsBatchProcessing: true,
  supportsStreaming: true,
  supportsAsync: true,
  supportsRealtimeProgress: true,
  offlineCapable: false,
  requiresInternet: true,
  requiresLicense: true,
};

// ── OCR Engine Capabilities ─────────────────────────────────────

export const OCR_ENGINE_CAPABILITIES: EngineCapabilities = {
  supportedFormats: ['pdf', 'jpg', 'jpeg', 'png', 'webp', 'bmp', 'tiff'],
  supportedOperations: ['ocr'],
  supportedLanguages: ['en', 'es', 'fr', 'de', 'it', 'pt', 'nl', 'ru', 'zh', 'ja', 'ko', 'ar'],
  capabilityCategories: ['ocr', 'image_processing'],
  maximumFileSize: 100 * 1024 * 1024, // 100MB
  maximumPages: 1000,
  supportsOCR: true,
  supportsTables: false,
  supportsCharts: false,
  supportsPivotTables: false,
  supportsSmartArt: false,
  supportsForms: false,
  supportsAnnotations: false,
  supportsBookmarks: false,
  supportsHeaders: false,
  supportsFooters: false,
  supportsDigitalSignatures: false,
  supportsPasswordProtectedFiles: false,
  supportsEmbeddedFonts: false,
  supportsHyperlinks: false,
  supportsMetadata: false,
  supportsImages: true,
  supportsVectorGraphics: false,
  supportsTransparentImages: true,
  supportsBatchProcessing: true,
  supportsStreaming: false,
  supportsAsync: true,
  supportsRealtimeProgress: false,
  offlineCapable: true,
  requiresInternet: false,
  requiresLicense: true,
};

// ── Image Processing Engine Capabilities ────────────────────────

export const IMAGE_ENGINE_CAPABILITIES: EngineCapabilities = {
  supportedFormats: ['jpg', 'jpeg', 'png', 'webp', 'bmp', 'tiff', 'svg', 'pdf'],
  supportedOperations: ['image_to_pdf', 'pdf_to_image'],
  supportedLanguages: ['en'],
  capabilityCategories: ['image_processing'],
  maximumFileSize: 50 * 1024 * 1024, // 50MB
  maximumPages: 100,
  supportsOCR: false,
  supportsTables: false,
  supportsCharts: false,
  supportsPivotTables: false,
  supportsSmartArt: false,
  supportsForms: false,
  supportsAnnotations: false,
  supportsBookmarks: false,
  supportsHeaders: false,
  supportsFooters: false,
  supportsDigitalSignatures: false,
  supportsPasswordProtectedFiles: false,
  supportsEmbeddedFonts: false,
  supportsHyperlinks: false,
  supportsMetadata: false,
  supportsImages: true,
  supportsVectorGraphics: true,
  supportsTransparentImages: true,
  supportsBatchProcessing: true,
  supportsStreaming: false,
  supportsAsync: true,
  supportsRealtimeProgress: false,
  offlineCapable: true,
  requiresInternet: false,
  requiresLicense: false,
};

// ── AI Processing Engine Capabilities ───────────────────────────

export const AI_ENGINE_CAPABILITIES: EngineCapabilities = {
  supportedFormats: ['pdf'],
  supportedOperations: ['ai_chat', 'translate_pdf', 'compare_pdf'],
  supportedLanguages: ['en', 'es', 'fr', 'de', 'it', 'pt', 'nl', 'ru', 'zh', 'ja', 'ko', 'ar'],
  capabilityCategories: ['ai_processing', 'comparison'],
  maximumFileSize: 100 * 1024 * 1024, // 100MB
  maximumPages: 1000,
  supportsOCR: false,
  supportsTables: true,
  supportsCharts: false,
  supportsPivotTables: false,
  supportsSmartArt: false,
  supportsForms: false,
  supportsAnnotations: true,
  supportsBookmarks: true,
  supportsHeaders: false,
  supportsFooters: false,
  supportsDigitalSignatures: false,
  supportsPasswordProtectedFiles: false,
  supportsEmbeddedFonts: false,
  supportsHyperlinks: false,
  supportsMetadata: true,
  supportsImages: true,
  supportsVectorGraphics: false,
  supportsTransparentImages: false,
  supportsBatchProcessing: false,
  supportsStreaming: true,
  supportsAsync: true,
  supportsRealtimeProgress: true,
  offlineCapable: false,
  requiresInternet: true,
  requiresLicense: true,
};

// ── PDF Editing Engine Capabilities ─────────────────────────────

export const PDF_EDITING_CAPABILITIES: EngineCapabilities = {
  supportedFormats: ['pdf'],
  supportedOperations: [
    'merge_pdf', 'split_pdf', 'compress_pdf', 'repair_pdf',
    'protect_pdf', 'unlock_pdf', 'sign_pdf', 'watermark',
    'rotate', 'extract_pages', 'organize_pdf', 'forms',
  ],
  supportedLanguages: ['en'],
  capabilityCategories: ['pdf_editing', 'security'],
  maximumFileSize: 200 * 1024 * 1024, // 200MB
  maximumPages: 2000,
  supportsOCR: false,
  supportsTables: true,
  supportsCharts: false,
  supportsPivotTables: false,
  supportsSmartArt: false,
  supportsForms: true,
  supportsAnnotations: true,
  supportsBookmarks: true,
  supportsHeaders: false,
  supportsFooters: false,
  supportsDigitalSignatures: true,
  supportsPasswordProtectedFiles: true,
  supportsEmbeddedFonts: true,
  supportsHyperlinks: true,
  supportsMetadata: true,
  supportsImages: true,
  supportsVectorGraphics: true,
  supportsTransparentImages: true,
  supportsBatchProcessing: true,
  supportsStreaming: false,
  supportsAsync: true,
  supportsRealtimeProgress: false,
  offlineCapable: true,
  requiresInternet: false,
  requiresLicense: false,
};

// ── Security Engine Capabilities ────────────────────────────────

export const SECURITY_ENGINE_CAPABILITIES: EngineCapabilities = {
  supportedFormats: ['pdf'],
  supportedOperations: ['protect_pdf', 'unlock_pdf', 'sign_pdf'],
  supportedLanguages: ['en'],
  capabilityCategories: ['security'],
  maximumFileSize: 100 * 1024 * 1024, // 100MB
  maximumPages: 1000,
  supportsOCR: false,
  supportsTables: false,
  supportsCharts: false,
  supportsPivotTables: false,
  supportsSmartArt: false,
  supportsForms: false,
  supportsAnnotations: false,
  supportsBookmarks: false,
  supportsHeaders: false,
  supportsFooters: false,
  supportsDigitalSignatures: true,
  supportsPasswordProtectedFiles: true,
  supportsEmbeddedFonts: false,
  supportsHyperlinks: false,
  supportsMetadata: true,
  supportsImages: false,
  supportsVectorGraphics: false,
  supportsTransparentImages: false,
  supportsBatchProcessing: true,
  supportsStreaming: false,
  supportsAsync: true,
  supportsRealtimeProgress: false,
  offlineCapable: true,
  requiresInternet: false,
  requiresLicense: false,
};

// ── Comparison Engine Capabilities ──────────────────────────────

export const COMPARISON_ENGINE_CAPABILITIES: EngineCapabilities = {
  supportedFormats: ['pdf'],
  supportedOperations: ['compare_pdf'],
  supportedLanguages: ['en'],
  capabilityCategories: ['comparison'],
  maximumFileSize: 100 * 1024 * 1024, // 100MB
  maximumPages: 1000,
  supportsOCR: false,
  supportsTables: true,
  supportsCharts: false,
  supportsPivotTables: false,
  supportsSmartArt: false,
  supportsForms: false,
  supportsAnnotations: true,
  supportsBookmarks: false,
  supportsHeaders: false,
  supportsFooters: false,
  supportsDigitalSignatures: false,
  supportsPasswordProtectedFiles: false,
  supportsEmbeddedFonts: false,
  supportsHyperlinks: false,
  supportsMetadata: true,
  supportsImages: true,
  supportsVectorGraphics: false,
  supportsTransparentImages: false,
  supportsBatchProcessing: false,
  supportsStreaming: false,
  supportsAsync: true,
  supportsRealtimeProgress: false,
  offlineCapable: true,
  requiresInternet: false,
  requiresLicense: false,
};

// ── Helper: Merge Capabilities ──────────────────────────────────

export function mergeCapabilities(
  base: EngineCapabilities,
  overrides: Partial<EngineCapabilities>,
): EngineCapabilities {
  return {
    ...base,
    ...overrides,
    supportedFormats: overrides.supportedFormats || base.supportedFormats,
    supportedOperations: overrides.supportedOperations || base.supportedOperations,
    supportedLanguages: overrides.supportedLanguages || base.supportedLanguages,
    capabilityCategories: overrides.capabilityCategories || base.capabilityCategories,
  };
}

// ── Helper: Get Capabilities for Engine Type ────────────────────

export function getCapabilitiesForEngineType(engineType: string): EngineCapabilities {
  switch (engineType) {
    case 'client':
      return CLIENT_ENGINE_CAPABILITIES;
    case 'local':
      return LOCAL_OFFICE_CAPABILITIES;
    case 'cloud':
      return CLOUD_OFFICE_CAPABILITIES;
    case 'enterprise':
      return ENTERPRISE_ENGINE_CAPABILITIES;
    case 'ocr':
      return OCR_ENGINE_CAPABILITIES;
    case 'image':
      return IMAGE_ENGINE_CAPABILITIES;
    case 'ai':
      return AI_ENGINE_CAPABILITIES;
    case 'pdf_editing':
      return PDF_EDITING_CAPABILITIES;
    case 'security':
      return SECURITY_ENGINE_CAPABILITIES;
    case 'comparison':
      return COMPARISON_ENGINE_CAPABILITIES;
    default:
      return CLIENT_ENGINE_CAPABILITIES;
  }
}
