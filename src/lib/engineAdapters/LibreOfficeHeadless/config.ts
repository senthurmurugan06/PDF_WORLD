/**
 * LibreOffice Headless Adapter - Configuration
 *
 * Configurable settings for the headless LibreOffice conversion engine.
 */

export interface LibreOfficeHeadlessConfig {
  /** Path to the libreoffice/soffice binary */
  binaryPath: string;

  /** Profile directory for LibreOffice (for isolation) */
  profileDir: string;

  /** Temporary working directory */
  tempDir: string;

  /** Conversion timeout in milliseconds */
  conversionTimeout: number;

  /** Maximum concurrent conversions */
  maxConcurrent: number;

  /** Maximum file size in bytes */
  maxFileSize: number;

  /** Enable PDF/A compliance */
  enablePdfA: boolean;

  /** Default PDF version */
  pdfVersion: string;

  /** Filter data for headless mode (disables UI) */
  filterData: string[];

  /** Additional command-line arguments */
  extraArgs: string[];

  /** Whether to keep temp files for debugging */
  keepTempFiles: boolean;

  /** LibreOffice user profile name for isolation */
  userProfileName: string;
}

export const DEFAULT_LIBREOFFICE_HEADLESS_CONFIG: LibreOfficeHeadlessConfig = {
  binaryPath: detectLibreOfficePath(),
  profileDir: '',
  tempDir: '/tmp/pdfworld-lo-conversion',
  conversionTimeout: 120000,
  maxConcurrent: 3,
  maxFileSize: 200 * 1024 * 1024,
  enablePdfA: false,
  pdfVersion: '1.7',
  filterData: [
    '_compress_images false',
    'skipEmptyPages true',
    'UseTaggedPDF true',
  ],
  extraArgs: [],
  keepTempFiles: false,
  userProfileName: 'pdfworld-converter',
};

function detectLibreOfficePath(): string {
  if (typeof process !== 'undefined' && process.platform) {
    switch (process.platform) {
      case 'darwin':
        return '/Applications/LibreOffice.app/Contents/MacOS/soffice';
      case 'win32':
        return 'C:\\Program Files\\LibreOffice\\program\\soffice.exe';
      default:
        return '/usr/bin/libreoffice';
    }
  }
  return '/usr/bin/libreoffice';
}

export function mergeHeadlessConfig(
  partial?: Partial<LibreOfficeHeadlessConfig>
): LibreOfficeHeadlessConfig {
  return { ...DEFAULT_LIBREOFFICE_HEADLESS_CONFIG, ...partial };
}
