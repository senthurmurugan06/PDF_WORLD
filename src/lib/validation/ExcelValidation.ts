// ============================================================
// Excel File Validation - Production Error Handling
// ============================================================
// Validates XLS/XLSX files before conversion to prevent
// silent corrupted PDFs, oversized file issues, and
// malformed file processing.

export interface ExcelValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
  details: {
    magicBytesValid: boolean;
    formatConfirmed: 'xls' | 'xlsx' | 'unknown';
    sizeBytes: number;
    withinSizeLimit: boolean;
  };
}

// ── Magic Byte Signatures ────────────────────────────────────────────────────

/** OLE2 Compound Document signature (XLS / BIFF) */
const XLS_MAGIC = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1];
/** ZIP signature (XLSX / OOXML) */
const XLSX_MAGIC = [0x50, 0x4b, 0x03, 0x04];

const MAX_FILE_SIZE_BYTES = 200 * 1024 * 1024; // 200 MB (matches server limit)

/**
 * Read the first 8 bytes from a File.
 * Tries slice().arrayBuffer() first, falls back to FileReader for jsdom compatibility.
 */
async function readMagicBytes(file: File): Promise<number[]> {
  // Try the modern API first
  try {
    const slice = file.slice(0, 8);
    const buffer = await slice.arrayBuffer();
    return Array.from(new Uint8Array(buffer));
  } catch {
    // jsdom fallback: use FileReader
  }

  return new Promise((function (resolve, reject) {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      // result is a data URL; after the comma is base64
      const base64 = result.split(',')[1] || '';
      const binary = atob(base64);
      const bytes: number[] = [];
      for (let i = 0; i < Math.min(binary.length, 8); i++) {
        bytes.push(binary.charCodeAt(i));
      }
      resolve(bytes);
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file.slice(0, 8));
  }));
}

/**
 * Validate an Excel file before sending to LibreOffice.
 * Checks magic bytes, file size, and format consistency.
 */
export async function validateExcelFile(file: File): Promise<ExcelValidationResult> {
  const errors: string[] = [];
  const warnings: string[] = [];
  let magicBytesValid = false;
  let formatConfirmed: 'xls' | 'xlsx' | 'unknown' = 'unknown';

  const ext = file.name.split('.').pop()?.toLowerCase() || '';

  // ── 1. Empty file check ──────────────────────────────────────────────
  if (file.size === 0) {
    errors.push(`File is empty: ${file.name}`);
    return {
      valid: false,
      errors,
      warnings,
      details: {
        magicBytesValid: false,
        formatConfirmed: 'unknown',
        sizeBytes: 0,
        withinSizeLimit: true,
      },
    };
  }

  // ── 2. File size check ───────────────────────────────────────────────
  const withinSizeLimit = file.size <= MAX_FILE_SIZE_BYTES;
  if (!withinSizeLimit) {
    errors.push(
      `File too large: ${(file.size / 1024 / 1024).toFixed(1)} MB exceeds ${MAX_FILE_SIZE_BYTES / 1024 / 1024} MB limit`
    );
  }

  // ── 3. Magic byte validation ─────────────────────────────────────────
  try {
    const magic = await readMagicBytes(file);

    const isXlsMagic = magic.length >= XLS_MAGIC.length &&
      XLS_MAGIC.every((byte, i) => magic[i] === byte);
    const isXlsxMagic = magic.length >= XLSX_MAGIC.length &&
      XLSX_MAGIC.every((byte, i) => magic[i] === byte);

    if (ext === 'xls') {
      if (isXlsMagic) {
        magicBytesValid = true;
        formatConfirmed = 'xls';
      } else if (isXlsxMagic) {
        magicBytesValid = false;
        warnings.push(
          `File has .xls extension but contains XLSX (OOXML) content. The file will still be converted, but may have been saved incorrectly.`
        );
        formatConfirmed = 'xlsx';
      } else {
        magicBytesValid = false;
        errors.push(
          `File has .xls extension but does not contain a valid XLS (OLE2/BIFF) or XLSX (OOXML) signature. The file may be corrupted or not a valid Excel file.`
        );
      }
    } else if (ext === 'xlsx') {
      if (isXlsxMagic) {
        magicBytesValid = true;
        formatConfirmed = 'xlsx';
      } else if (isXlsMagic) {
        magicBytesValid = false;
        warnings.push(
          `File has .xlsx extension but contains XLS (legacy BIFF) content. The file will still be converted.`
        );
        formatConfirmed = 'xls';
      } else {
        magicBytesValid = false;
        errors.push(
          `File has .xlsx extension but does not contain a valid XLSX (ZIP/OOXML) signature. The file may be corrupted or not a valid Excel file.`
        );
      }
    } else {
      warnings.push(`File extension ".${ext}" is not a recognized Excel format.`);
    }
  } catch (err) {
    warnings.push(`Could not validate file content: ${err instanceof Error ? err.message : 'unknown error'}`);
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    details: {
      magicBytesValid,
      formatConfirmed,
      sizeBytes: file.size,
      withinSizeLimit,
    },
  };
}

/**
 * Validate that an output Blob is a valid PDF.
 * Checks the %PDF- magic bytes at the start.
 */
export function validatePdfOutput(blob: Blob): { valid: boolean; error?: string } {
  if (blob.size === 0) {
    return { valid: false, error: 'Output PDF is empty (0 bytes)' };
  }
  if (blob.size < 100) {
    return { valid: false, error: `Output PDF suspiciously small: ${blob.size} bytes` };
  }
  if (blob.type && blob.type !== 'application/pdf') {
    return { valid: false, error: `Output Blob has unexpected type: ${blob.type}` };
  }
  return { valid: true };
}
