/**
 * Complexity Rules
 *
 * Rule definitions for evaluating document complexity.
 * Each rule examines a specific aspect of the document analysis.
 */

import type { DocumentAnalysis } from '../analyzers/types';
import type { ComplexityRule, RuleResult } from './ComplexityTypes';

// ── Structure Rules ─────────────────────────────────────────────

const PAGE_COUNT_HIGH: ComplexityRule = {
  id: 'structure_page_count_high',
  name: 'High Page Count',
  description: 'Document has more than 500 pages',
  category: 'structure',
  severity: 'high',
  weight: 0.15,
  evaluate: (analysis: DocumentAnalysis): RuleResult => {
    const pages = analysis.metadata.pageCount;
    if (pages > 500) {
      return { triggered: true, scoreImpact: 25, reason: `${pages} pages exceeds 500-page threshold` };
    }
    if (pages > 200) {
      return { triggered: true, scoreImpact: 15, reason: `${pages} pages exceeds 200-page threshold` };
    }
    if (pages > 100) {
      return { triggered: true, scoreImpact: 8, reason: `${pages} pages exceeds 100-page threshold` };
    }
    return { triggered: false, scoreImpact: 0, reason: 'Page count within normal range' };
  },
};

const PAGE_COUNT_MODERATE: ComplexityRule = {
  id: 'structure_page_count_moderate',
  name: 'Moderate Page Count',
  description: 'Document has 50-100 pages',
  category: 'structure',
  severity: 'medium',
  weight: 0.1,
  evaluate: (analysis: DocumentAnalysis): RuleResult => {
    const pages = analysis.metadata.pageCount;
    if (pages > 50 && pages <= 100) {
      return { triggered: true, scoreImpact: 5, reason: `${pages} pages is moderately large` };
    }
    return { triggered: false, scoreImpact: 0, reason: 'Page count within normal range' };
  },
};

const CUSTOM_PAGE_SIZES: ComplexityRule = {
  id: 'structure_custom_page_sizes',
  name: 'Custom Page Sizes',
  description: 'Document uses non-standard page sizes',
  category: 'structure',
  severity: 'medium',
  weight: 0.08,
  evaluate: (analysis: DocumentAnalysis): RuleResult => {
    const pageSize = analysis.metadata.pageSize;
    if (pageSize && !pageSize.name) {
      return { triggered: true, scoreImpact: 8, reason: 'Non-standard page size detected' };
    }
    return { triggered: false, scoreImpact: 0, reason: 'Standard page size' };
  },
};

const LARGE_FILE_SIZE: ComplexityRule = {
  id: 'structure_large_file',
  name: 'Large File Size',
  description: 'Document file size exceeds thresholds',
  category: 'structure',
  severity: 'high',
  weight: 0.12,
  evaluate: (analysis: DocumentAnalysis): RuleResult => {
    const sizeMB = analysis.fileSize / (1024 * 1024);
    if (sizeMB > 100) {
      return { triggered: true, scoreImpact: 20, reason: `${sizeMB.toFixed(1)}MB exceeds 100MB threshold` };
    }
    if (sizeMB > 50) {
      return { triggered: true, scoreImpact: 12, reason: `${sizeMB.toFixed(1)}MB exceeds 50MB threshold` };
    }
    if (sizeMB > 20) {
      return { triggered: true, scoreImpact: 6, reason: `${sizeMB.toFixed(1)}MB exceeds 20MB threshold` };
    }
    return { triggered: false, scoreImpact: 0, reason: 'File size within normal range' };
  },
};

// ── Content Rules ───────────────────────────────────────────────

const IMAGE_COUNT_HIGH: ComplexityRule = {
  id: 'content_image_count_high',
  name: 'High Image Count',
  description: 'Document contains more than 100 images',
  category: 'content',
  severity: 'high',
  weight: 0.12,
  evaluate: (analysis: DocumentAnalysis): RuleResult => {
    const images = analysis.statistics.imageCount;
    if (images > 100) {
      return { triggered: true, scoreImpact: 20, reason: `${images} images exceeds 100-image threshold` };
    }
    if (images > 50) {
      return { triggered: true, scoreImpact: 12, reason: `${images} images exceeds 50-image threshold` };
    }
    if (images > 20) {
      return { triggered: true, scoreImpact: 6, reason: `${images} images exceeds 20-image threshold` };
    }
    return { triggered: false, scoreImpact: 0, reason: 'Image count within normal range' };
  },
};

const TABLE_COMPLEXITY: ComplexityRule = {
  id: 'content_table_complexity',
  name: 'Complex Tables',
  description: 'Document contains many or complex tables',
  category: 'content',
  severity: 'medium',
  weight: 0.1,
  evaluate: (analysis: DocumentAnalysis): RuleResult => {
    const tables = analysis.statistics.tableCount;
    if (tables > 20) {
      return { triggered: true, scoreImpact: 15, reason: `${tables} tables exceeds 20-table threshold` };
    }
    if (tables > 10) {
      return { triggered: true, scoreImpact: 8, reason: `${tables} tables exceeds 10-table threshold` };
    }
    return { triggered: false, scoreImpact: 0, reason: 'Table count within normal range' };
  },
};

const CHART_COMPLEXITY: ComplexityRule = {
  id: 'content_chart_complexity',
  name: 'Complex Charts',
  description: 'Document contains charts or pivot tables',
  category: 'content',
  severity: 'medium',
  weight: 0.08,
  evaluate: (analysis: DocumentAnalysis): RuleResult => {
    const charts = analysis.statistics.chartCount;
    if (charts > 10) {
      return { triggered: true, scoreImpact: 12, reason: `${charts} charts exceeds 10-chart threshold` };
    }
    if (charts > 5) {
      return { triggered: true, scoreImpact: 6, reason: `${charts} charts exceeds 5-chart threshold` };
    }
    return { triggered: false, scoreImpact: 0, reason: 'Chart count within normal range' };
  },
};

const FORM_FIELDS: ComplexityRule = {
  id: 'content_form_fields',
  name: 'Form Fields',
  description: 'Document contains interactive form fields',
  category: 'content',
  severity: 'medium',
  weight: 0.1,
  evaluate: (analysis: DocumentAnalysis): RuleResult => {
    const forms = analysis.statistics.formFieldCount;
    if (forms > 50) {
      return { triggered: true, scoreImpact: 15, reason: `${forms} form fields exceeds 50-field threshold` };
    }
    if (forms > 20) {
      return { triggered: true, scoreImpact: 8, reason: `${forms} form fields exceeds 20-field threshold` };
    }
    if (forms > 0) {
      return { triggered: true, scoreImpact: 4, reason: `${forms} form fields detected` };
    }
    return { triggered: false, scoreImpact: 0, reason: 'No form fields detected' };
  },
};

const HYPERLINKS: ComplexityRule = {
  id: 'content_hyperlinks',
  name: 'Hyperlinks',
  description: 'Document contains many hyperlinks',
  category: 'content',
  severity: 'low',
  weight: 0.05,
  evaluate: (analysis: DocumentAnalysis): RuleResult => {
    const links = analysis.statistics.hyperlinkCount;
    if (links > 100) {
      return { triggered: true, scoreImpact: 8, reason: `${links} hyperlinks exceeds 100-link threshold` };
    }
    if (links > 50) {
      return { triggered: true, scoreImpact: 4, reason: `${links} hyperlinks exceeds 50-link threshold` };
    }
    return { triggered: false, scoreImpact: 0, reason: 'Hyperlink count within normal range' };
  },
};

// ── Formatting Rules ────────────────────────────────────────────

const EMBEDDED_FONTS: ComplexityRule = {
  id: 'formatting_embedded_fonts',
  name: 'Embedded Fonts',
  description: 'Document contains embedded fonts',
  category: 'formatting',
  severity: 'medium',
  weight: 0.08,
  evaluate: (analysis: DocumentAnalysis): RuleResult => {
    if (analysis.features.hasEmbeddedFonts) {
      return { triggered: true, scoreImpact: 10, reason: 'Embedded fonts increase rendering complexity' };
    }
    return { triggered: false, scoreImpact: 0, reason: 'No embedded fonts' };
  },
};

const HEADERS_FOOTERS: ComplexityRule = {
  id: 'formatting_headers_footers',
  name: 'Headers and Footers',
  description: 'Document contains headers and footers',
  category: 'formatting',
  severity: 'low',
  weight: 0.04,
  evaluate: (analysis: DocumentAnalysis): RuleResult => {
    if (analysis.features.hasHeaders && analysis.features.hasFooters) {
      return { triggered: true, scoreImpact: 5, reason: 'Headers and footers increase layout complexity' };
    }
    if (analysis.features.hasHeaders || analysis.features.hasFooters) {
      return { triggered: true, scoreImpact: 3, reason: 'Headers or footers detected' };
    }
    return { triggered: false, scoreImpact: 0, reason: 'No headers or footers' };
  },
};

const WATERMARKS: ComplexityRule = {
  id: 'formatting_watermarks',
  name: 'Watermarks',
  description: 'Document contains watermarks',
  category: 'formatting',
  severity: 'low',
  weight: 0.05,
  evaluate: (analysis: DocumentAnalysis): RuleResult => {
    if (analysis.features.hasWatermarks) {
      return { triggered: true, scoreImpact: 6, reason: 'Watermarks add overlay complexity' };
    }
    return { triggered: false, scoreImpact: 0, reason: 'No watermarks' };
  },
};

const SHAPES: ComplexityRule = {
  id: 'formatting_shapes',
  name: 'Shapes and Objects',
  description: 'Document contains shapes or SmartArt',
  category: 'formatting',
  severity: 'medium',
  weight: 0.07,
  evaluate: (analysis: DocumentAnalysis): RuleResult => {
    if (analysis.features.hasShapes) {
      return { triggered: true, scoreImpact: 8, reason: 'Shapes and objects increase rendering complexity' };
    }
    return { triggered: false, scoreImpact: 0, reason: 'No shapes detected' };
  },
};

// ── Security Rules ──────────────────────────────────────────────

const ENCRYPTION: ComplexityRule = {
  id: 'security_encryption',
  name: 'Encryption',
  description: 'Document is encrypted or password-protected',
  category: 'security',
  severity: 'critical',
  weight: 0.2,
  evaluate: (analysis: DocumentAnalysis): RuleResult => {
    if (analysis.features.passwordProtected) {
      return { triggered: true, scoreImpact: 25, reason: 'Password protection requires decryption' };
    }
    if (analysis.features.encrypted) {
      return { triggered: true, scoreImpact: 20, reason: 'Encryption requires special handling' };
    }
    return { triggered: false, scoreImpact: 0, reason: 'No encryption detected' };
  },
};

const DIGITAL_SIGNATURE: ComplexityRule = {
  id: 'security_digital_signature',
  name: 'Digital Signature',
  description: 'Document contains digital signatures',
  category: 'security',
  severity: 'high',
  weight: 0.12,
  evaluate: (analysis: DocumentAnalysis): RuleResult => {
    if (analysis.features.hasDigitalSignature) {
      return { triggered: true, scoreImpact: 15, reason: 'Digital signatures require careful preservation' };
    }
    return { triggered: false, scoreImpact: 0, reason: 'No digital signatures' };
  },
};

const OCR_REQUIRED: ComplexityRule = {
  id: 'security_ocr_required',
  name: 'OCR Required',
  description: 'Document requires OCR processing',
  category: 'security',
  severity: 'high',
  weight: 0.15,
  evaluate: (analysis: DocumentAnalysis): RuleResult => {
    if (analysis.features.hasOcrRequired) {
      return { triggered: true, scoreImpact: 20, reason: 'OCR processing is computationally expensive' };
    }
    if (analysis.features.scanned) {
      return { triggered: true, scoreImpact: 15, reason: 'Scanned document may require OCR' };
    }
    return { triggered: false, scoreImpact: 0, reason: 'No OCR required' };
  },
};

// ── Media Rules ─────────────────────────────────────────────────

const SCANNED_PAGES: ComplexityRule = {
  id: 'media_scanned_pages',
  name: 'Scanned Pages',
  description: 'Document contains scanned pages',
  category: 'media',
  severity: 'high',
  weight: 0.12,
  evaluate: (analysis: DocumentAnalysis): RuleResult => {
    if (analysis.features.scanned) {
      return { triggered: true, scoreImpact: 15, reason: 'Scanned pages require image processing' };
    }
    return { triggered: false, scoreImpact: 0, reason: 'No scanned pages' };
  },
};

const QR_CODES: ComplexityRule = {
  id: 'media_qr_codes',
  name: 'QR Codes',
  description: 'Document contains QR codes or barcodes',
  category: 'media',
  severity: 'low',
  weight: 0.04,
  evaluate: (analysis: DocumentAnalysis): RuleResult => {
    if (analysis.features.hasQrCodes || analysis.features.hasBarcodes) {
      return { triggered: true, scoreImpact: 4, reason: 'QR codes or barcodes detected' };
    }
    return { triggered: false, scoreImpact: 0, reason: 'No QR codes or barcodes' };
  },
};

const LOGOS: ComplexityRule = {
  id: 'media_logos',
  name: 'Logos',
  description: 'Document contains logos',
  category: 'media',
  severity: 'low',
  weight: 0.03,
  evaluate: (analysis: DocumentAnalysis): RuleResult => {
    if (analysis.features.hasLogos) {
      return { triggered: true, scoreImpact: 3, reason: 'Logos add image complexity' };
    }
    return { triggered: false, scoreImpact: 0, reason: 'No logos detected' };
  },
};

// ── Language Rules ──────────────────────────────────────────────

const MIXED_LANGUAGES: ComplexityRule = {
  id: 'language_mixed',
  name: 'Mixed Languages',
  description: 'Document contains multiple languages',
  category: 'language',
  severity: 'medium',
  weight: 0.08,
  evaluate: (analysis: DocumentAnalysis): RuleResult => {
    const langCount = analysis.language.languages.length;
    if (langCount > 3) {
      return { triggered: true, scoreImpact: 12, reason: `${langCount} languages detected increases complexity` };
    }
    if (langCount > 1) {
      return { triggered: true, scoreImpact: 6, reason: `${langCount} languages detected` };
    }
    return { triggered: false, scoreImpact: 0, reason: 'Single language detected' };
  },
};

const LOW_LANGUAGE_CONFIDENCE: ComplexityRule = {
  id: 'language_low_confidence',
  name: 'Low Language Confidence',
  description: 'Language detection confidence is low',
  category: 'language',
  severity: 'medium',
  weight: 0.06,
  evaluate: (analysis: DocumentAnalysis): RuleResult => {
    if (analysis.language.confidence < 0.5) {
      return { triggered: true, scoreImpact: 8, reason: 'Low language confidence may indicate mixed content' };
    }
    if (analysis.language.confidence < 0.7) {
      return { triggered: true, scoreImpact: 4, reason: 'Moderate language confidence' };
    }
    return { triggered: false, scoreImpact: 0, reason: 'High language confidence' };
  },
};

// ── Performance Rules ───────────────────────────────────────────

const ESTIMATED_PROCESSING_TIME: ComplexityRule = {
  id: 'performance_processing_time',
  name: 'Long Processing Time',
  description: 'Estimated processing time exceeds thresholds',
  category: 'performance',
  severity: 'high',
  weight: 0.1,
  evaluate: (analysis: DocumentAnalysis): RuleResult => {
    const timeMs = analysis.statistics.estimatedProcessingTimeMs;
    if (timeMs > 30000) {
      return { triggered: true, scoreImpact: 15, reason: `${(timeMs / 1000).toFixed(1)}s estimated processing time` };
    }
    if (timeMs > 10000) {
      return { triggered: true, scoreImpact: 8, reason: `${(timeMs / 1000).toFixed(1)}s estimated processing time` };
    }
    return { triggered: false, scoreImpact: 0, reason: 'Processing time within normal range' };
  },
};

const WORD_COUNT_HIGH: ComplexityRule = {
  id: 'performance_word_count_high',
  name: 'High Word Count',
  description: 'Document contains many words',
  category: 'performance',
  severity: 'medium',
  weight: 0.08,
  evaluate: (analysis: DocumentAnalysis): RuleResult => {
    const words = analysis.statistics.wordCount;
    if (words > 100000) {
      return { triggered: true, scoreImpact: 12, reason: `${words.toLocaleString()} words exceeds 100K threshold` };
    }
    if (words > 50000) {
      return { triggered: true, scoreImpact: 6, reason: `${words.toLocaleString()} words exceeds 50K threshold` };
    }
    return { triggered: false, scoreImpact: 0, reason: 'Word count within normal range' };
  },
};

// ── Quality Rules ───────────────────────────────────────────────

const BOOKMARKS: ComplexityRule = {
  id: 'quality_bookmarks',
  name: 'Bookmarks',
  description: 'Document contains bookmarks',
  category: 'quality',
  severity: 'low',
  weight: 0.03,
  evaluate: (analysis: DocumentAnalysis): RuleResult => {
    if (analysis.features.hasBookmarks) {
      return { triggered: true, scoreImpact: 3, reason: 'Bookmarks add navigation complexity' };
    }
    return { triggered: false, scoreImpact: 0, reason: 'No bookmarks' };
  },
};

const COMMENTS: ComplexityRule = {
  id: 'quality_comments',
  name: 'Comments',
  description: 'Document contains comments or annotations',
  category: 'quality',
  severity: 'low',
  weight: 0.04,
  evaluate: (analysis: DocumentAnalysis): RuleResult => {
    if (analysis.features.hasComments) {
      return { triggered: true, scoreImpact: 4, reason: 'Comments and annotations add complexity' };
    }
    return { triggered: false, scoreImpact: 0, reason: 'No comments or annotations' };
  },
};

const ATTACHMENTS: ComplexityRule = {
  id: 'quality_attachments',
  name: 'Attachments',
  description: 'Document contains embedded attachments',
  category: 'quality',
  severity: 'medium',
  weight: 0.06,
  evaluate: (analysis: DocumentAnalysis): RuleResult => {
    if (analysis.features.hasAttachments) {
      return { triggered: true, scoreImpact: 8, reason: 'Attachments increase file complexity' };
    }
    return { triggered: false, scoreImpact: 0, reason: 'No attachments' };
  },
};

// ── All Rules Export ────────────────────────────────────────────

export const ALL_COMPLEXITY_RULES: readonly ComplexityRule[] = [
  // Structure
  PAGE_COUNT_HIGH,
  PAGE_COUNT_MODERATE,
  CUSTOM_PAGE_SIZES,
  LARGE_FILE_SIZE,
  // Content
  IMAGE_COUNT_HIGH,
  TABLE_COMPLEXITY,
  CHART_COMPLEXITY,
  FORM_FIELDS,
  HYPERLINKS,
  // Formatting
  EMBEDDED_FONTS,
  HEADERS_FOOTERS,
  WATERMARKS,
  SHAPES,
  // Security
  ENCRYPTION,
  DIGITAL_SIGNATURE,
  OCR_REQUIRED,
  // Media
  SCANNED_PAGES,
  QR_CODES,
  LOGOS,
  // Language
  MIXED_LANGUAGES,
  LOW_LANGUAGE_CONFIDENCE,
  // Performance
  ESTIMATED_PROCESSING_TIME,
  WORD_COUNT_HIGH,
  // Quality
  BOOKMARKS,
  COMMENTS,
  ATTACHMENTS,
];
