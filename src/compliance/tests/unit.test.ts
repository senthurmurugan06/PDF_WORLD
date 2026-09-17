// ============================================================
// PDFWorld Compliance - Unit Tests
// ============================================================

import { describe, it, expect, beforeEach } from 'vitest';
import { ImmutableAuditService } from '../audit/ImmutableAuditService';
import { GDPRService } from '../gdpr/GDPRService';
import { PrivacyService } from '../privacy/PrivacyService';
import { RetentionService } from '../retention/RetentionService';
import { EncryptionService } from '../encryption/EncryptionService';
import { LegalHoldService } from '../legalHold/LegalHoldService';
import { IncidentService } from '../incidents/IncidentService';
import { RiskService } from '../risk/RiskService';
import { PolicyService } from '../policies/PolicyService';
import { ReportsService } from '../reports/ReportsService';

describe('Immutable Audit Service', () => {
  let service: ImmutableAuditService;

  beforeEach(() => {
    service = new ImmutableAuditService();
  });

  it('should record audit events', async () => {
    const log = await service.record({
      organizationId: 'org123',
      userId: 'user123',
      category: 'authentication',
      eventType: 'auth.login',
      resourceType: 'session',
    });

    expect(log).toBeDefined();
    expect(log.entry.eventType).toBe('auth.login');
    expect(log.hash).toBeDefined();
  });

  it('should verify chain integrity', async () => {
    await service.record({
      organizationId: 'org123',
      userId: 'user123',
      category: 'authentication',
      eventType: 'auth.login',
      resourceType: 'session',
    });

    await service.record({
      organizationId: 'org123',
      userId: 'user123',
      category: 'user_action',
      eventType: 'document.upload',
      resourceType: 'document',
    });

    const result = await service.verifyChainIntegrity('org123');
    expect(result.valid).toBe(true);
  });

  it('should query audit logs', async () => {
    await service.record({
      organizationId: 'org123',
      userId: 'user123',
      category: 'authentication',
      eventType: 'auth.login',
      resourceType: 'session',
    });

    const logs = await service.query({ organizationId: 'org123' });
    expect(logs.length).toBe(1);
  });

  it('should return audit stats', async () => {
    await service.record({
      organizationId: 'org123',
      userId: 'user123',
      category: 'authentication',
      eventType: 'auth.login',
      resourceType: 'session',
    });

    const stats = await service.getStats('org123');
    expect(stats.totalEvents).toBe(1);
  });
});

describe('GDPR Service', () => {
  let service: GDPRService;

  beforeEach(() => {
    service = new GDPRService();
  });

  it('should create GDPR request', async () => {
    const request = await service.createRequest({
      organizationId: 'org123',
      userId: 'user123',
      type: 'access',
      description: 'User requested data access',
    });

    expect(request).toBeDefined();
    expect(request.type).toBe('access');
    expect(request.status).toBe('pending');
  });

  it('should process GDPR request', async () => {
    const request = await service.createRequest({
      organizationId: 'org123',
      userId: 'user123',
      type: 'erasure',
    });

    const processed = await service.processRequest(request.id, {
      status: 'completed',
      processedBy: 'admin',
      response: 'Data deleted successfully',
    });

    expect(processed?.status).toBe('completed');
  });

  it('should record consent', async () => {
    const consent = await service.recordConsent({
      userId: 'user123',
      organizationId: 'org123',
      consentType: 'analytics',
      granted: true,
      purpose: 'Usage analytics',
    });

    expect(consent).toBeDefined();
    expect(consent.granted).toBe(true);
  });

  it('should return GDPR stats', async () => {
    await service.createRequest({
      organizationId: 'org123',
      userId: 'user123',
      type: 'access',
    });

    const stats = await service.getStats('org123');
    expect(stats.totalRequests).toBe(1);
  });
});

describe('Privacy Service', () => {
  let service: PrivacyService;

  beforeEach(() => {
    service = new PrivacyService();
  });

  it('should update privacy settings', async () => {
    const settings = await service.updatePrivacySettings('org123', {
      dataClassification: 'confidential',
      encryptionRequired: true,
    });

    expect(settings.dataClassification).toBe('confidential');
    expect(settings.encryptionRequired).toBe(true);
  });

  it('should detect sensitive data', async () => {
    const detections = await service.detectSensitiveData({
      documentId: 'doc123',
      content: 'Contact me at test@example.com or call 555-123-4567',
      organizationId: 'org123',
    });

    expect(detections.length).toBeGreaterThan(0);
  });

  it('should classify data', async () => {
    const result = await service.classifyData('My SSN is 123-45-6789');
    expect(result.classification).toBe('restricted');
  });

  it('should record cookie consent', async () => {
    const consent = await service.recordCookieConsent({
      userId: 'user123',
      essential: true,
      analytics: true,
      marketing: false,
      preferences: true,
    });

    expect(consent).toBeDefined();
    expect(consent.analytics).toBe(true);
  });
});

describe('Retention Service', () => {
  let service: RetentionService;

  beforeEach(() => {
    service = new RetentionService();
  });

  it('should create retention policy', async () => {
    const policy = await service.createPolicy({
      organizationId: 'org123',
      name: 'Audit Logs',
      resourceType: 'audit_logs',
      retentionDays: 2555,
      action: 'archive',
    });

    expect(policy).toBeDefined();
    expect(policy.retentionDays).toBe(2555);
  });

  it('should execute retention', async () => {
    const policy = await service.createPolicy({
      organizationId: 'org123',
      name: 'Temp Files',
      resourceType: 'temp_files',
      retentionDays: 7,
      action: 'delete',
    });

    const execution = await service.executeRetention(policy.id);
    expect(execution).toBeDefined();
    expect(execution.status).toBe('success');
  });

  it('should return default policies', async () => {
    const defaults = await service.getDefaultPolicies('org123');
    expect(defaults.length).toBeGreaterThan(0);
  });
});

describe('Encryption Service', () => {
  let service: EncryptionService;

  beforeEach(() => {
    service = new EncryptionService();
  });

  it('should create encryption key', async () => {
    const key = await service.createKey({
      organizationId: 'org123',
      type: 'tenant',
    });

    expect(key).toBeDefined();
    expect(key.keyMaterial).toBeDefined();
  });

  it('should encrypt and decrypt data', async () => {
    const key = await service.createKey({
      organizationId: 'org123',
      type: 'data',
    });

    const original = Buffer.from('Hello, World!');
    const { ciphertext, iv, tag } = await service.encrypt({
      keyId: key.id,
      data: original,
    });

    const decrypted = await service.decrypt({
      keyId: key.id,
      ciphertext,
      iv,
      tag,
    });

    expect(decrypted.toString()).toBe('Hello, World!');
  });

  it('should rotate key', async () => {
    const key = await service.createKey({
      organizationId: 'org123',
      type: 'tenant',
    });

    const rotated = await service.rotateKey(key.id);
    expect(rotated?.keyVersion).toBe(2);
  });
});

describe('Legal Hold Service', () => {
  let service: LegalHoldService;

  beforeEach(() => {
    service = new LegalHoldService();
  });

  it('should place legal hold', async () => {
    const hold = await service.placeHold({
      organizationId: 'org123',
      name: 'Litigation Hold',
      description: 'Preserve all documents for case',
      createdBy: 'admin',
      resourceIds: ['doc1', 'doc2'],
      resourceType: 'document',
    });

    expect(hold).toBeDefined();
    expect(hold.status).toBe('active');
  });

  it('should release legal hold', async () => {
    const hold = await service.placeHold({
      organizationId: 'org123',
      name: 'Test Hold',
      createdBy: 'admin',
      resourceIds: ['doc1'],
      resourceType: 'document',
    });

    const released = await service.releaseHold({
      id: hold.id,
      releasedBy: 'admin',
      reason: 'Case closed',
    });

    expect(released?.status).toBe('released');
  });

  it('should check if resource is on hold', async () => {
    await service.placeHold({
      organizationId: 'org123',
      name: 'Test Hold',
      createdBy: 'admin',
      resourceIds: ['doc1'],
      resourceType: 'document',
    });

    const onHold = await service.isResourceOnHold('doc1', 'org123');
    expect(onHold).toBe(true);
  });
});

describe('Incident Service', () => {
  let service: IncidentService;

  beforeEach(() => {
    service = new IncidentService();
  });

  it('should create incident', async () => {
    const incident = await service.createIncident({
      organizationId: 'org123',
      title: 'Data Breach',
      description: 'Unauthorized access detected',
      severity: 'high',
      category: 'security',
      affectedResources: ['user123'],
      reportedBy: 'admin',
    });

    expect(incident).toBeDefined();
    expect(incident.severity).toBe('high');
  });

  it('should update incident status', async () => {
    const incident = await service.createIncident({
      organizationId: 'org123',
      title: 'Test Incident',
      description: 'Test',
      severity: 'medium',
      category: 'test',
      affectedResources: [],
      reportedBy: 'admin',
    });

    const updated = await service.updateIncidentStatus(
      incident.id,
      'investigating',
      'analyst'
    );

    expect(updated?.status).toBe('investigating');
  });

  it('should return incident stats', async () => {
    await service.createIncident({
      organizationId: 'org123',
      title: 'Test',
      description: 'Test',
      severity: 'low',
      category: 'test',
      affectedResources: [],
      reportedBy: 'admin',
    });

    const stats = await service.getStats('org123');
    expect(stats.totalIncidents).toBe(1);
  });
});

describe('Risk Service', () => {
  let service: RiskService;

  beforeEach(() => {
    service = new RiskService();
  });

  it('should create risk', async () => {
    const risk = await service.createRisk({
      organizationId: 'org123',
      title: 'Data Loss Risk',
      description: 'Risk of data loss due to inadequate backups',
      category: 'operational',
      level: 'high',
      owner: 'admin',
      reviewDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    });

    expect(risk).toBeDefined();
    expect(risk.level).toBe('high');
  });

  it('should update risk status', async () => {
    const risk = await service.createRisk({
      organizationId: 'org123',
      title: 'Test Risk',
      description: 'Test',
      category: 'test',
      level: 'medium',
      owner: 'admin',
      reviewDate: new Date(),
    });

    const updated = await service.updateRiskStatus(risk.id, 'mitigating', 'admin');
    expect(updated?.status).toBe('mitigating');
  });

  it('should return risk stats', async () => {
    await service.createRisk({
      organizationId: 'org123',
      title: 'Test',
      description: 'Test',
      category: 'test',
      level: 'low',
      owner: 'admin',
      reviewDate: new Date(),
    });

    const stats = await service.getStats('org123');
    expect(stats.totalRisks).toBe(1);
  });
});

describe('Policy Service', () => {
  let service: PolicyService;

  beforeEach(() => {
    service = new PolicyService();
  });

  it('should create policy', async () => {
    const policy = await service.createPolicy({
      organizationId: 'org123',
      type: 'security',
      name: 'Security Policy',
      description: 'Enterprise security policy',
      content: 'All users must use MFA.',
      effectiveDate: new Date(),
      reviewDate: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
      owner: 'admin',
    });

    expect(policy).toBeDefined();
    expect(policy.type).toBe('security');
  });

  it('should approve policy', async () => {
    const policy = await service.createPolicy({
      organizationId: 'org123',
      type: 'security',
      name: 'Test Policy',
      description: 'Test',
      content: 'Test content',
      effectiveDate: new Date(),
      reviewDate: new Date(),
      owner: 'admin',
    });

    const approved = await service.approvePolicy(policy.id, 'ceo');
    expect(approved?.approvedBy).toBe('ceo');
  });

  it('should return default policies', async () => {
    const defaults = await service.getDefaultPolicies('org123');
    expect(defaults.length).toBeGreaterThan(0);
  });
});

describe('Reports Service', () => {
  let service: ReportsService;

  beforeEach(() => {
    service = new ReportsService();
  });

  it('should generate audit report', async () => {
    const report = await service.generateAuditReport(
      'org123',
      { start: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000), end: new Date() },
      'admin'
    );

    expect(report).toBeDefined();
    expect(report.type).toBe('audit');
  });

  it('should generate compliance report', async () => {
    const report = await service.generateComplianceReport(
      'org123',
      { start: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000), end: new Date() },
      'admin'
    );

    expect(report).toBeDefined();
    expect(report.type).toBe('compliance');
  });

  it('should return compliance status', async () => {
    const status = await service.getComplianceStatus('org123');
    expect(status.overallScore).toBeGreaterThan(0);
  });
});
