/**
 * Metadata Extractor
 *
 * Extracts metadata from various file types and raw buffers.
 */

import type { DocumentMetadata, PageSize, SupportedFileType, FileCategory } from '../types';

const MIME_MAP: Record<string, string> = {
  pdf: 'application/pdf',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  ppt: 'application/vnd.ms-powerpoint',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  csv: 'text/csv',
  txt: 'text/plain',
  rtf: 'application/rtf',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  bmp: 'image/bmp',
  tiff: 'image/tiff',
  svg: 'image/svg+xml',
  html: 'text/html',
  htm: 'text/html',
  md: 'text/markdown',
  markdown: 'text/markdown',
};

const CATEGORY_MAP: Record<string, FileCategory> = {
  pdf: 'pdf',
  doc: 'word', docx: 'word',
  ppt: 'powerpoint', pptx: 'powerpoint',
  xls: 'excel', xlsx: 'excel', csv: 'excel',
  txt: 'text', rtf: 'text',
  jpg: 'image', jpeg: 'image', png: 'image', webp: 'image',
  bmp: 'image', tiff: 'image', svg: 'image',
  html: 'web', htm: 'web', md: 'web', markdown: 'web',
};

export function getMimeType(extension: string): string {
  return MIME_MAP[extension.toLowerCase()] || 'application/octet-stream';
}

export function getFileCategory(extension: string): FileCategory {
  return CATEGORY_MAP[extension.toLowerCase()] || 'unknown';
}

export function getSupportedFileType(fileName: string): SupportedFileType | null {
  const ext = fileName.split('.').pop()?.toLowerCase();
  if (!ext) return null;
  const valid: readonly string[] = [
    'pdf', 'doc', 'docx', 'ppt', 'pptx',
    'xls', 'xlsx', 'csv', 'txt', 'rtf',
    'jpg', 'jpeg', 'png', 'webp', 'bmp', 'tiff', 'svg',
    'html', 'htm', 'md', 'markdown',
  ];
  return valid.includes(ext) ? ext as SupportedFileType : null;
}

export function extractBasicMetadata(file: File): DocumentMetadata {
  const ext = file.name.split('.').pop()?.toLowerCase() || '';
  return {
    fileSize: file.size,
    mimeType: getMimeType(ext),
    fileExtension: ext,
    pageCount: 0,
    orientation: 'unknown',
  };
}

/**
 * Detect page size from PDF page dimensions (in points)
 */
export function detectPageSize(widthPt: number, heightPt: number): PageSize {
  const common: Array<{ name: string; w: number; h: number }> = [
    { name: 'A4', w: 595, h: 842 },
    { name: 'Letter', w: 612, h: 792 },
    { name: 'Legal', w: 612, h: 1008 },
    { name: 'A3', w: 842, h: 1191 },
    { name: 'A5', w: 420, h: 595 },
    { name: 'B5', w: 499, h: 709 },
    { name: 'Executive', w: 522, h: 756 },
    { name: 'Tabloid', w: 792, h: 1224 },
  ];

  for (const size of common) {
    const dw = Math.abs(widthPt - size.w);
    const dh = Math.abs(heightPt - size.h);
    if (dw < 5 && dh < 5) {
      return { width: size.w, height: size.h, unit: 'pt', name: size.name };
    }
    // Check landscape
    const dwL = Math.abs(widthPt - size.h);
    const dhL = Math.abs(heightPt - size.w);
    if (dwL < 5 && dhL < 5) {
      return { width: size.h, height: size.w, unit: 'pt', name: size.name };
    }
  }

  return { width: widthPt, height: heightPt, unit: 'pt' };
}

/**
 * Determine orientation from dimensions
 */
export function detectOrientation(width: number, height: number): 'portrait' | 'landscape' | 'square' {
  const ratio = width / height;
  if (Math.abs(ratio - 1) < 0.02) return 'square';
  return ratio > 1 ? 'landscape' : 'portrait';
}

/**
 * Format file size for logging
 */
export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
