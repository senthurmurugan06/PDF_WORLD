

export const TEST_TIMEOUTS = {
  FAST: 1000,
  MEDIUM: 5000,
  SLOW: 15000,
  CONVERSION: 30000,
  AI: 20000,
  E2E: 60000,
};

export const TEST_ORGS = {
  PRIMARY: { id: 'org-001', name: 'Test Corp', slug: 'test-corp', plan: 'enterprise' },
  SECONDARY: { id: 'org-002', name: 'Secondary Inc', slug: 'secondary-inc', plan: 'pro' },
  FREE: { id: 'org-003', name: 'Free Tier Org', slug: 'free-tier', plan: 'free' },
};

export const TEST_USERS = {
  ADMIN: { id: 'user-001', email: 'admin@test.com', role: 'platform_admin', orgId: 'org-001' },
  OWNER: { id: 'user-002', email: 'owner@test.com', role: 'org_owner', orgId: 'org-001' },
  EDITOR: { id: 'user-003', email: 'editor@test.com', role: 'editor', orgId: 'org-001' },
  VIEWER: { id: 'user-004', email: 'viewer@test.com', role: 'viewer', orgId: 'org-001' },
  GUEST: { id: 'user-005', email: 'guest@test.com', role: 'guest', orgId: 'org-001' },
  CROSS_ORG: { id: 'user-006', email: 'cross@test.com', role: 'editor', orgId: 'org-002' },
};

export const TEST_DOCUMENTS = {
  SIMPLE_PDF: { name: 'simple.pdf', type: 'application/pdf', size: 1024 },
  COMPLEX_PDF: { name: 'complex.pdf', type: 'application/pdf', size: 102400 },
  WORD_DOC: { name: 'document.docx', type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', size: 51200 },
  EXCEL_FILE: { name: 'spreadsheet.xlsx', type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', size: 76800 },
  POWERPOINT: { name: 'presentation.pptx', type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', size: 102400 },
  HTML_FILE: { name: 'page.html', type: 'text/html', size: 2048 },
  IMAGE_JPG: { name: 'photo.jpg', type: 'image/jpeg', size: 204800 },
  IMAGE_PNG: { name: 'screenshot.png', type: 'image/png', size: 153600 },
  SCANNED_PDF: { name: 'scanned.pdf', type: 'application/pdf', size: 512000 },
  UNICODE_PDF: { name: 'unicode.pdf', type: 'application/pdf', size: 10240 },
  LARGE_PDF: { name: 'large.pdf', type: 'application/pdf', size: 52428800 },
  EMPTY_FILE: { name: 'empty.pdf', type: 'application/pdf', size: 0 },
  CORRUPTED: { name: 'corrupted.pdf', type: 'application/pdf', size: 512 },
  PASSWORD_PDF: { name: 'protected.pdf', type: 'application/pdf', size: 20480 },
  RTL_DOC: { name: 'rtl.pdf', type: 'application/pdf', size: 10240 },
  CJK_DOC: { name: 'cjk.pdf', type: 'application/pdf', size: 15360 },
  HINDI_DOC: { name: 'hindi.pdf', type: 'application/pdf', size: 10240 },
  TAMIL_DOC: { name: 'tamil.pdf', type: 'application/pdf', size: 10240 },
};

export const TEST_AI_PROMPTS = {
  SUMMARIZE: 'Summarize this document',
  TRANSLATE_ES: 'Translate this to Spanish',
  TRANSLATE_FR: 'Translate this to French',
  TRANSLATE_ZH: 'Translate this to Chinese',
  CHAT: 'What are the key points in this document?',
  SEARCH: 'Find information about revenue',
};

export const PERFORMANCE_THRESHOLDS = {
  UPLOAD_SMALL_MS: 2000,
  UPLOAD_LARGE_MS: 10000,
  CONVERSION_SIMPLE_MS: 5000,
  CONVERSION_COMPLEX_MS: 15000,
  AI_RESPONSE_MS: 10000,
  API_RESPONSE_MS: 1000,
  MEMORY_LIMIT_MB: 512,
  CPU_THRESHOLD_PERCENT: 80,
};

export const SECURITY_CONFIG = {
  JWT_EXPIRY: '1h',
  REFRESH_TOKEN_EXPIRY: '7d',
  MAX_LOGIN_ATTEMPTS: 5,
  LOCKOUT_DURATION_MS: 900000,
  MIN_PASSWORD_LENGTH: 12,
  RATE_LIMIT_WINDOW_MS: 60000,
  RATE_LIMIT_MAX_REQUESTS: 100,
};

export function createMockPDFBuffer(pages: number = 1): Buffer {
  const buffers: Buffer[] = [];
  for (let i = 0; i < pages; i++) {
    buffers.push(Buffer.from(`%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/MediaBox[0 0 612 792]/Parent 2 0 R>>endobj\nxref\n0 4\n0000000000 65535 f \n0000000009 00000 n \n0000000058 00000 n \n0000000115 00000 n \ntrailer<</Size 4/Root 1 0 R>>\nstartxref\n190\n%%EOF`));
  }
  return Buffer.concat(buffers);
}

export function createMockTextContent(): string {
  return `PDFWorld Enterprise Test Document
====================================

Section 1: Introduction
This document is used for system testing of the PDFWorld platform.
It contains various elements including text, tables, and formatting.

Section 2: Financial Summary
Revenue: $1,234,567
Expenses: $987,654
Profit: $246,913

Section 3: Product Roadmap
Q1: Feature A
Q2: Feature B
Q3: Feature C
Q4: Feature D

Section 4: Contact Information
Email: test@pdfworld.com
Phone: +1-555-0123
Address: 123 Test Street, Testville, TS 12345`;
}

export function createMockWordContent(): string {
  return `<html><body><h1>Test Document</h1><p>This is a test document with <b>bold</b> and <i>italic</i> text.</p><table><tr><td>Cell 1</td><td>Cell 2</td></tr></table></body></html>`;
}

export function createMockExcelContent(): string {
  return `Name,Department,Salary,Start Date\nJohn Doe,Engineering,95000,2020-01-15\nJane Smith,Marketing,82000,2019-06-01\nBob Johnson,Sales,78000,2021-03-10`;
}

export function createMockHTMLContent(): string {
  return `<!DOCTYPE html><html><head><title>Test Page</title></head><body><h1>Hello World</h1><p>This is a test page.</p><img src="test.jpg" alt="Test Image"/></body></html>`;
}

export function createMockImageBuffer(format: 'jpg' | 'png' = 'jpg'): Buffer {
  if (format === 'png') {
    return Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52]);
  }
  return Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01]);
}

export function createMockPasswordProtectedPDF(): Buffer {
  return Buffer.from(`%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R/Encrypt 4 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/MediaBox[0 0 612 792]/Parent 2 0 R>>endobj\n4 0 obj<</Type/CryptFilter/U 5 0 R/Filter/Standard/V 2/R 3/Length 40/O (test)/U (test)>>endobj\nxref\n0 5\ntrailer<</Size 5/Root 1 0 R>>\nstartxref\n0\n%%EOF`);
}

export function createMockCorruptedPDF(): Buffer {
  return Buffer.from('NOT A VALID PDF FILE - CORRUPTED DATA %%%$$$###');
}

export function createEmptyPDF(): Buffer {
  return Buffer.from('');
}

export function createUnicodeContent(): { text: string; label: string }[] {
  return [
    { text: '你好世界', label: 'Chinese (Simplified)' },
    { text: 'こんにちは世界', label: 'Japanese' },
    { text: '안녕하세요 세계', label: 'Korean' },
    { text: 'مرحبا بالعالم', label: 'Arabic (RTL)' },
    { text: 'नमस्ते दुनिया', label: 'Hindi' },
    { text: 'வணக்கம் உலகம்', label: 'Tamil' },
    { text: 'Привет мир', label: 'Russian' },
    { text: 'Γεια σου κόσμε', label: 'Greek' },
    { text: 'Überprüfung', label: 'German (Umlauts)' },
    { text: 'Ñoño', label: 'Spanish (Ñ)' },
    { text: 'Ångström', label: 'Scandinavian' },
    { text: 'Ωμέγα', label: 'Greek Omega' },
  ];
}

export function createRTLContent(): { text: string; label: string }[] {
  return [
    { text: 'مرحبا بالعالم', label: 'Arabic' },
    { text: 'שלום עולם', label: 'Hebrew' },
    { text: 'فارسی', label: 'Persian' },
    { text: 'اردو', label: 'Urdu' },
  ];
}

export function createMockConversionOptions() {
  return {
    pageSize: 'A4' as const,
    orientation: 'portrait' as const,
    margins: { top: 72, right: 72, bottom: 72, left: 72 },
    preserveColors: true,
    preserveHyperlinks: true,
    quality: 'high' as const,
  };
}

export function createMockRoutingRequest(format: string = 'docx') {
  return {
    documentContext: {
      format,
      size: 51200,
      pageEstimate: 10,
      hasImages: false,
      hasTables: false,
      hasComplexLayout: false,
      hasEmbeddedFonts: false,
      hasMacros: false,
      hasExternalLinks: false,
      complexity: 'LOW' as const,
    },
    preferences: {
      quality: 'high' as const,
      speed: 'normal' as const,
      offline: false,
    },
  };
}

export function createMockWorkerRegistration() {
  return {
    type: 'conversion' as const,
    endpoint: 'http://localhost:3001',
    capabilities: ['pdf', 'docx', 'xlsx', 'pptx'],
    maxConcurrentJobs: 5,
    metadata: { version: '1.0.0', region: 'us-east-1' },
  };
}

export function createMockAuditEntry() {
  return {
    organizationId: 'org-001',
    userId: 'user-001',
    category: 'document' as const,
    eventType: 'document.converted' as const,
    resourceType: 'document',
    resourceId: 'doc-001',
    action: 'convert',
    details: { from: 'docx', to: 'pdf' },
    ipAddress: '127.0.0.1',
    userAgent: 'TestAgent/1.0',
  };
}

export function createMockGDPRRequest() {
  return {
    organizationId: 'org-001',
    userId: 'user-001',
    type: 'access' as const,
    description: 'Data access request for testing',
  };
}

export function createMockEncryptionKey() {
  return {
    organizationId: 'org-001',
    type: 'data' as const,
    algorithm: 'AES-256-GCM' as const,
  };
}

export function createMockIncident() {
  return {
    organizationId: 'org-001',
    title: 'Test Incident',
    description: 'A test security incident for validation',
    severity: 'medium' as const,
    category: 'unauthorized_access' as const,
    affectedResources: ['doc-001'],
    reportedBy: 'user-001',
  };
}

export function createMockRetentionPolicy() {
  return {
    organizationId: 'org-001',
    name: 'Test Retention Policy',
    resourceType: 'document' as const,
    retentionDays: 365,
    action: 'delete' as const,
    enabled: true,
  };
}

export function createMockWorkspaceRequest() {
  return {
    organizationId: 'org-001',
    name: 'Test Workspace',
    description: 'A test workspace',
    type: 'shared' as const,
    ownerId: 'user-001',
  };
}

export function createMockTeamRequest() {
  return {
    organizationId: 'org-001',
    name: 'Engineering Team',
    description: 'Test engineering team',
    leaderId: 'user-001',
  };
}

export function createMockInviteRequest() {
  return {
    organizationId: 'org-001',
    email: 'newuser@test.com',
    role: 'editor' as const,
    invitedBy: 'user-001',
  };
}

export function createMockCacheConfig() {
  return {
    maxSize: 1000,
    defaultTTL: 60000,
    strategy: 'lru' as const,
    enableMetrics: true,
  };
}

export function createMockPerformanceConfig() {
  return {
    enableMetrics: true,
    metricsInterval: 5000,
    enableAlerts: true,
    alertThresholds: {
      memoryUsagePercent: 80,
      cpuUsagePercent: 80,
      responseTimeMs: 5000,
      errorRatePercent: 5,
    },
  };
}

export function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

export function generateRandomString(length: number): string {
  return Math.random().toString(36).substring(2, 2 + length);
}

export function generateRandomEmail(): string {
  return `test-${generateRandomString(8)}@test.com`;
}

export function assertValidPDF(buffer: Buffer): void {
  const header = buffer.subarray(0, 5).toString('ascii');
  if (header !== '%PDF-') {
    throw new Error(`Invalid PDF header: ${header}`);
  }
}

export function assertValidJSON(obj: unknown): void {
  if (typeof obj !== 'object' || obj === null) {
    throw new Error('Expected object');
  }
}

export function assertNoSensitiveData(text: string): void {
  const patterns = [
    /\b\d{3}-\d{2}-\d{4}\b/, // SSN
    /\b\d{16}\b/, // Credit card
    /password\s*[:=]\s*\S+/i,
    /secret\s*[:=]\s*\S+/i,
    /api[_-]?key\s*[:=]\s*\S+/i,
  ];
  for (const pattern of patterns) {
    if (pattern.test(text)) {
      throw new Error(`Sensitive data found matching pattern: ${pattern}`);
    }
  }
}
