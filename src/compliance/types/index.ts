// ============================================================
// PDFWorld Compliance - Core Types
// ============================================================

// ============================================================
// Audit Types
// ============================================================

export type AuditCategory = 
  | 'authentication'
  | 'user_action'
  | 'administrative'
  | 'security'
  | 'infrastructure'
  | 'deployment'
  | 'data_access'
  | 'privacy'
  | 'compliance';

export type AuditEventType = 
  // Authentication
  | 'auth.login'
  | 'auth.logout'
  | 'auth.login_failed'
  | 'auth.password_reset'
  | 'auth.mfa_enabled'
  | 'auth.mfa_disabled'
  | 'auth.session_created'
  | 'auth.session_terminated'
  // User Actions
  | 'document.upload'
  | 'document.download'
  | 'document.convert'
  | 'document.ocr'
  | 'document.ai_request'
  | 'document.delete'
  | 'document.restore'
  | 'document.rename'
  | 'document.share'
  | 'document.export'
  // Administrative
  | 'admin.role_change'
  | 'admin.permission_change'
  | 'admin.org_change'
  | 'admin.workspace_change'
  | 'admin.api_key_change'
  | 'admin.billing_change'
  // Security
  | 'security.rate_limit_violation'
  | 'security.permission_denied'
  | 'security.suspicious_activity'
  | 'security.api_abuse'
  | 'security.token_revocation'
  // Infrastructure
  | 'infra.worker_restart'
  | 'infra.libreoffice_failure'
  | 'infra.database_failure'
  | 'infra.redis_failure'
  | 'infra.queue_overflow'
  // Deployment
  | 'deployment.started'
  | 'deployment.completed'
  | 'deployment.failed'
  // Privacy
  | 'privacy.data_export'
  | 'privacy.data_deletion'
  | 'privacy.consent_change'
  | 'privacy.privacy_request'
  // Compliance
  | 'compliance.legal_hold_placed'
  | 'compliance.legal_hold_released'
  | 'compliance.retention_enforced'
  | 'compliance.key_rotation';

export interface AuditLogEntry {
  id: string;
  organizationId: string;
  userId: string;
  category: AuditCategory;
  eventType: AuditEventType;
  resourceType: string;
  resourceId?: string;
  details: Record<string, unknown>;
  ipAddress?: string;
  userAgent?: string;
  sessionId?: string;
  timestamp: Date;
  hash: string;
  previousHash: string;
  version: number;
}

export interface ImmutableAuditLog {
  id: string;
  entry: AuditLogEntry;
  hash: string;
  previousHash: string;
  signature?: string;
  timestamp: Date;
  verified: boolean;
}

export interface AuditQuery {
  organizationId: string;
  userId?: string;
  category?: AuditCategory;
  eventType?: AuditEventType;
  resourceType?: string;
  resourceId?: string;
  startDate?: Date;
  endDate?: Date;
  limit?: number;
  offset?: number;
  sortBy?: 'timestamp' | 'eventType';
  sortOrder?: 'asc' | 'desc';
}

export interface AuditStats {
  totalEvents: number;
  eventsByCategory: Record<AuditCategory, number>;
  eventsByType: Record<string, number>;
  eventsByUser: Record<string, number>;
  eventsByResource: Record<string, number>;
  averageEventsPerDay: number;
  peakActivityHour: number;
}

// ============================================================
// GDPR Types
// ============================================================

export type GDPRRequestType = 
  | 'access'
  | 'rectification'
  | 'erasure'
  | 'portability'
  | 'restriction'
  | 'objection';

export type GDPRRequestStatus = 
  | 'pending'
  | 'processing'
  | 'completed'
  | 'rejected'
  | 'expired';

export interface GDPRRequest {
  id: string;
  organizationId: string;
  userId: string;
  type: GDPRRequestType;
  status: GDPRRequestStatus;
  description?: string;
  response?: string;
  data?: Record<string, unknown>;
  processedBy?: string;
  processedAt?: Date;
  expiresAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface GDPRDataExport {
  id: string;
  requestId: string;
  userId: string;
  format: 'json' | 'csv' | 'zip' | 'pdf';
  data: Record<string, unknown>;
  downloadUrl?: string;
  expiresAt?: Date;
  createdAt: Date;
}

export interface GDPRDataDeletion {
  id: string;
  requestId: string;
  userId: string;
  deletionType: 'soft' | 'permanent' | 'scheduled';
  scheduledAt?: Date;
  completedAt?: Date;
  verificationRequired: boolean;
  verified: boolean;
  createdAt: Date;
}

export interface ConsentRecord {
  id: string;
  userId: string;
  organizationId: string;
  consentType: string;
  granted: boolean;
  purpose: string;
  timestamp: Date;
  expiresAt?: Date;
  revokedAt?: Date;
}

export interface DataProcessingRecord {
  id: string;
  organizationId: string;
  processingActivity: string;
  purpose: string;
  dataCategories: string[];
  dataSubjects: string[];
  recipients: string[];
  retentionPeriod: number;
  securityMeasures: string[];
  createdAt: Date;
  updatedAt: Date;
}

// ============================================================
// Privacy Types
// ============================================================

export type DataClassification = 
  | 'public'
  | 'internal'
  | 'confidential'
  | 'restricted'
  | 'top_secret';

export interface PrivacySettings {
  organizationId: string;
  dataClassification: DataClassification;
  encryptionRequired: boolean;
  accessLogging: boolean;
  retentionDays: number;
  allowExport: boolean;
  allowSharing: boolean;
  requireConsent: boolean;
  updatedAt: Date;
}

export interface SensitiveDataDetection {
  id: string;
  documentId: string;
  dataType: string;
  classification: DataClassification;
  location: string;
  confidence: number;
  action: 'flag' | 'redact' | 'encrypt' | 'block';
  detectedAt: Date;
}

export interface CookieConsent {
  id: string;
  userId: string;
  essential: boolean;
  analytics: boolean;
  marketing: boolean;
  preferences: boolean;
  timestamp: Date;
  expiresAt: Date;
}

// ============================================================
// Retention Types
// ============================================================

export type RetentionResourceType = 
  | 'audit_logs'
  | 'ai_history'
  | 'conversion_history'
  | 'ocr_results'
  | 'system_logs'
  | 'backups'
  | 'documents'
  | 'temp_files'
  | 'organizations'
  | 'custom';

export interface RetentionPolicy {
  id: string;
  organizationId: string;
  name: string;
  description?: string;
  resourceType: RetentionResourceType;
  retentionDays: number;
  action: 'delete' | 'archive' | 'anonymize';
  enabled: boolean;
  conditions?: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

export interface RetentionExecution {
  id: string;
  policyId: string;
  organizationId: string;
  resourcesDeleted: number;
  resourcesArchived: number;
  executedAt: Date;
  duration: number;
  status: 'success' | 'partial' | 'failed';
  error?: string;
}

export interface RetentionSchedule {
  id: string;
  policyId: string;
  cronExpression: string;
  nextRun: Date;
  lastRun?: Date;
  enabled: boolean;
}

// ============================================================
// Encryption Types
// ============================================================

export type EncryptionAlgorithm = 'AES-256-GCM' | 'AES-256-CBC' | 'ChaCha20-Poly1305';
export type KeyType = 'master' | 'tenant' | 'data' | 'backup';

export interface EncryptionKey {
  id: string;
  organizationId: string;
  type: KeyType;
  algorithm: EncryptionAlgorithm;
  keyMaterial: string;
  keyVersion: number;
  createdAt: Date;
  expiresAt: Date;
  rotatedAt?: Date;
  enabled: boolean;
}

export interface KeyRotationPolicy {
  id: string;
  organizationId: string;
  keyType: KeyType;
  rotationDays: number;
  notifyBeforeDays: number;
  autoRotate: boolean;
  enabled: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface EncryptionOperation {
  id: string;
  keyId: string;
  algorithm: EncryptionAlgorithm;
  operation: 'encrypt' | 'decrypt';
  inputSize: number;
  outputSize: number;
  duration: number;
  timestamp: Date;
}

// ============================================================
// Legal Hold Types
// ============================================================

export type LegalHoldStatus = 'active' | 'released' | 'expired';

export interface LegalHold {
  id: string;
  organizationId: string;
  name: string;
  description?: string;
  caseNumber?: string;
  status: LegalHoldStatus;
  createdBy: string;
  releasedBy?: string;
  releasedAt?: Date;
  expiresAt?: Date;
  resourceIds: string[];
  resourceType: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface LegalHoldAction {
  id: string;
  legalHoldId: string;
  action: 'placed' | 'released' | 'extended' | 'modified';
  performedBy: string;
  details?: Record<string, unknown>;
  timestamp: Date;
}

// ============================================================
// Incident Types
// ============================================================

export type IncidentSeverity = 'low' | 'medium' | 'high' | 'critical';
export type IncidentStatus = 'open' | 'investigating' | 'contained' | 'resolved' | 'closed';

export interface SecurityIncident {
  id: string;
  organizationId: string;
  title: string;
  description: string;
  severity: IncidentSeverity;
  status: IncidentStatus;
  category: string;
  affectedResources: string[];
  reportedBy: string;
  assignedTo?: string;
  rootCause?: string;
  resolution?: string;
  timeline: IncidentTimelineEntry[];
  lessonsLearned?: string;
  createdAt: Date;
  updatedAt: Date;
  resolvedAt?: Date;
}

export interface IncidentTimelineEntry {
  id: string;
  timestamp: Date;
  action: string;
  performedBy: string;
  details?: Record<string, unknown>;
}

// ============================================================
// Risk Types
// ============================================================

export type RiskLevel = 'low' | 'medium' | 'high' | 'critical';
export type RiskStatus = 'identified' | 'assessed' | 'mitigating' | 'mitigated' | 'accepted' | 'closed';

export interface Risk {
  id: string;
  organizationId: string;
  title: string;
  description: string;
  category: string;
  level: RiskLevel;
  status: RiskStatus;
  owner: string;
  mitigation?: string;
  identifiedAt: Date;
  reviewDate: Date;
  lastReviewedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

// ============================================================
// Policy Types
// ============================================================

export type PolicyType = 
  | 'security'
  | 'retention'
  | 'privacy'
  | 'access'
  | 'password'
  | 'session'
  | 'acceptable_use'
  | 'incident_response'
  | 'business_continuity';

export interface Policy {
  id: string;
  organizationId: string;
  type: PolicyType;
  name: string;
  description: string;
  content: string;
  version: number;
  effectiveDate: Date;
  reviewDate: Date;
  owner: string;
  approvedBy?: string;
  approvedAt?: Date;
  enabled: boolean;
  createdAt: Date;
  updatedAt: Date;
}

// ============================================================
// Compliance Report Types
// ============================================================

export type ReportType = 
  | 'audit'
  | 'access'
  | 'privacy'
  | 'compliance'
  | 'security'
  | 'incident'
  | 'retention'
  | 'risk';

export interface ComplianceReport {
  id: string;
  organizationId: string;
  type: ReportType;
  title: string;
  period: {
    start: Date;
    end: Date;
  };
  data: Record<string, unknown>;
  generatedBy: string;
  generatedAt: Date;
  format: 'json' | 'pdf' | 'csv';
  downloadUrl?: string;
}

export interface ComplianceStatus {
  organizationId: string;
  overallScore: number;
  categories: {
    gdpr: number;
    soc2: number;
    iso27001: number;
    nist: number;
  };
  lastAssessment: Date;
  nextAssessment: Date;
  openFindings: number;
  criticalFindings: number;
}
