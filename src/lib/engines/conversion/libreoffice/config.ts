/**
 * LibreOffice UNO Bridge Server Configuration
 *
 * This module provides configuration and setup for a local LibreOffice
 * UNO bridge server that enables high-fidelity document conversion.
 *
 * The bridge server runs locally and communicates with LibreOffice
 * headless mode to perform conversions with full Office fidelity.
 */

/**
 * LibreOffice server configuration
 */
export interface LibreOfficeServerConfig {
  /**
   * Server URL (e.g., http://localhost:8080)
   */
  readonly serverUrl: string;

  /**
   * API key for authentication (optional)
   */
  readonly apiKey?: string;

  /**
   * Request timeout in milliseconds
   */
  readonly timeout: number;

  /**
   * Maximum concurrent conversions
   */
  readonly maxConcurrent: number;

  /**
   * Retry attempts on failure
   */
  readonly maxRetries: number;

  /**
   * Retry delay in milliseconds
   */
  readonly retryDelay: number;

  /**
   * LibreOffice executable path (for auto-start)
   */
  readonly libreOfficePath?: string;

  /**
   * Enable auto-start of LibreOffice if not running
   */
  readonly autoStart: boolean;

  /**
   * Enable health check monitoring
   */
  readonly healthCheckEnabled: boolean;

  /**
   * Health check interval in milliseconds
   */
  readonly healthCheckInterval: number;
}

/**
 * Default configuration
 */
export const DEFAULT_LIBREOFFICE_CONFIG: LibreOfficeServerConfig = {
  serverUrl: 'http://localhost:8080',
  timeout: 300000, // 5 minutes
  maxConcurrent: 3,
  maxRetries: 3,
  retryDelay: 1000,
  autoStart: false,
  healthCheckEnabled: true,
  healthCheckInterval: 30000, // 30 seconds
};

/**
 * LibreOffice server health status
 */
export interface LibreOfficeHealthStatus {
  readonly isHealthy: boolean;
  readonly serverUrl: string;
  readonly version?: string;
  readonly uptime?: number;
  readonly activeConversions?: number;
  readonly lastCheck: Date;
  readonly error?: string;
}

/**
 * LibreOffice conversion status
 */
export interface LibreOfficeConversionStatus {
  readonly jobId: string;
  readonly status: 'pending' | 'processing' | 'completed' | 'failed';
  readonly progress?: number;
  readonly outputUrl?: string;
  readonly error?: string;
  readonly createdAt: Date;
  readonly completedAt?: Date;
}

/**
 * LibreOffice server capabilities
 */
export interface LibreOfficeCapabilities {
  readonly supportedInputFormats: readonly string[];
  readonly supportedOutputFormats: readonly string[];
  readonly maxFileSize: number;
  readonly fontEmbedding: boolean;
  readonly layoutPreservation: boolean;
}

/**
 * Get default LibreOffice capabilities
 */
export function getDefaultCapabilities(): LibreOfficeCapabilities {
  return {
    supportedInputFormats: [
      'doc', 'docx', 'odt', 'rtf', 'txt', 'html', 'htm',
      'xls', 'xlsx', 'ods', 'csv', 'tsv',
      'ppt', 'pptx', 'odp', 'key',
      'pdf', 'svg', 'png', 'jpg', 'jpeg', 'gif', 'bmp', 'tiff',
    ],
    supportedOutputFormats: [
      'pdf', 'docx', 'doc', 'odt', 'rtf', 'txt', 'html',
      'xlsx', 'xls', 'ods', 'csv',
      'pptx', 'ppt', 'odp',
      'png', 'jpg', 'jpeg', 'gif', 'bmp', 'tiff', 'svg',
    ],
    maxFileSize: 500 * 1024 * 1024, // 500MB
    fontEmbedding: true,
    layoutPreservation: true,
  };
}

/**
 * LibreOffice server setup instructions
 */
export const SETUP_INSTRUCTIONS = `
# LibreOffice UNO Bridge Server Setup

## Prerequisites

1. **LibreOffice** must be installed on the system
   - macOS: \`brew install --cask libreoffice\`
   - Ubuntu: \`sudo apt install libreoffice\`
   - Windows: Download from https://www.libreoffice.org/

2. **Java Runtime Environment (JRE)** is required for UNO bridge
   - macOS: \`brew install openjdk\`
   - Ubuntu: \`sudo apt install default-jre\`

## Server Setup

### Option 1: Using the provided Node.js bridge

\`\`\`bash
# Navigate to the server directory
cd src/lib/engines/conversion/libreoffice-server

# Install dependencies
npm install

# Start the server
npm start
\`\`\`

### Option 2: Using Python UNO bridge

\`\`\`bash
# Install Python UNO bridge
pip install unoconv

# Start the server
python server.py
\`\`\`

### Option 3: Using LibreOffice Online (for production)

1. Install LibreOffice Online (LOOL)
2. Configure the server URL in the application
3. Set the API key for authentication

## Configuration

Create a configuration file \`.env\` in the server directory:

\`\`\`env
PORT=8080
LIBREOFFICE_PATH=/usr/bin/libreoffice
MAX_CONCURRENT=3
TIMEOUT=300000
API_KEY=your-secret-api-key
\`\`\`

## Testing the Server

1. Start the server
2. Open your browser and navigate to \`http://localhost:8080/health\`
3. You should see the health status of the server

## Integration with PDFWorld

1. Go to Settings > Conversion Engine
2. Select "Local Office Engine"
3. Enter the server URL: \`http://localhost:8080\`
4. Enter the API key (if configured)
5. Test the connection
6. Save the settings

## Troubleshooting

- **Server won't start**: Ensure LibreOffice and JRE are installed
- **Conversion fails**: Check LibreOffice permissions and disk space
- **Timeout errors**: Increase the timeout setting for large files
- **Connection refused**: Verify the server is running and the URL is correct
`;

/**
 * Create LibreOffice server configuration
 */
export function createLibreOfficeConfig(
  overrides: Partial<LibreOfficeServerConfig> = {},
): LibreOfficeServerConfig {
  return {
    ...DEFAULT_LIBREOFFICE_CONFIG,
    ...overrides,
  };
}

/**
 * Validate LibreOffice configuration
 */
export function validateLibreOfficeConfig(
  config: Partial<LibreOfficeServerConfig>,
): { isValid: boolean; errors: string[] } {
  const errors: string[] = [];

  if (config.serverUrl && !config.serverUrl.startsWith('http')) {
    errors.push('Server URL must start with http:// or https://');
  }

  if (config.timeout && config.timeout < 1000) {
    errors.push('Timeout must be at least 1000ms');
  }

  if (config.maxConcurrent && (config.maxConcurrent < 1 || config.maxConcurrent > 10)) {
    errors.push('Max concurrent conversions must be between 1 and 10');
  }

  if (config.maxRetries && (config.maxRetries < 0 || config.maxRetries > 5)) {
    errors.push('Max retries must be between 0 and 5');
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
}
