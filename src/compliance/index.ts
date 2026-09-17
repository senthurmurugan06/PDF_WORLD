// ============================================================
// PDFWorld Compliance - Main Index
// ============================================================

export * from './types';

export { ImmutableAuditService, createImmutableAuditService } from './audit/ImmutableAuditService';
export { GDPRService, createGDPRService } from './gdpr/GDPRService';
export { PrivacyService, createPrivacyService } from './privacy/PrivacyService';
export { RetentionService, createRetentionService } from './retention/RetentionService';
export { EncryptionService, createEncryptionService } from './encryption/EncryptionService';
export { LegalHoldService, createLegalHoldService } from './legalHold/LegalHoldService';
export { IncidentService, createIncidentService } from './incidents/IncidentService';
export { RiskService, createRiskService } from './risk/RiskService';
export { PolicyService, createPolicyService } from './policies/PolicyService';
export { ReportsService, createReportsService } from './reports/ReportsService';

import { ImmutableAuditService, createImmutableAuditService } from './audit/ImmutableAuditService';
import { GDPRService, createGDPRService } from './gdpr/GDPRService';
import { PrivacyService, createPrivacyService } from './privacy/PrivacyService';
import { RetentionService, createRetentionService } from './retention/RetentionService';
import { EncryptionService, createEncryptionService } from './encryption/EncryptionService';
import { LegalHoldService, createLegalHoldService } from './legalHold/LegalHoldService';
import { IncidentService, createIncidentService } from './incidents/IncidentService';
import { RiskService, createRiskService } from './risk/RiskService';
import { PolicyService, createPolicyService } from './policies/PolicyService';
import { ReportsService, createReportsService } from './reports/ReportsService';

export interface CompliancePlatform {
  audit: ImmutableAuditService;
  gdpr: GDPRService;
  privacy: PrivacyService;
  retention: RetentionService;
  encryption: EncryptionService;
  legalHold: LegalHoldService;
  incidents: IncidentService;
  risk: RiskService;
  policies: PolicyService;
  reports: ReportsService;
}

export function createCompliancePlatform(): CompliancePlatform {
  return {
    audit: createImmutableAuditService(),
    gdpr: createGDPRService(),
    privacy: createPrivacyService(),
    retention: createRetentionService(),
    encryption: createEncryptionService(),
    legalHold: createLegalHoldService(),
    incidents: createIncidentService(),
    risk: createRiskService(),
    policies: createPolicyService(),
    reports: createReportsService(),
  };
}

export const compliancePlatform = createCompliancePlatform();
