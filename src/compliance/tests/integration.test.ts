// ============================================================
// PDFWorld Compliance - Integration Tests
// ============================================================

import { describe, it, expect, beforeEach } from 'vitest';
import { createCompliancePlatform } from '../index';

describe('Compliance Platform Integration', () => {
  let platform: ReturnType<typeof createCompliancePlatform>;

  beforeEach(() => {
    platform = createCompliancePlatform();
  });

  describe('Audit Trail', () => {
    it('should record and verify audit chain', async () => {
      await platform.audit.record({
        organizationId: 'org123',
        userId: 'user1',
        category: 'authentication',
        eventType: 'auth.login',
        resourceType: 'session',
      });

      await platform.audit.record({
        organizationId: 'org123',
        userId: 'user1',
        category: 'user_action',
        eventType: 'document.upload',
        resourceType: 'document',
        resourceId: 'doc123',
      });

      const integrity = await platform.audit.verifyChainIntegrity('org123');
      expect(integrity.valid).toBe(true);
    });
  });

  describe('GDPR Compliance', () => {
    it('should handle data subject request lifecycle', async () => {
      const request = await platform.gdpr.requestDataAccess('user123', 'org123');
      expect(request.status).toBe('pending');

      const exportData = await platform.gdpr.createDataExport({
        requestId: request.id,
        userId: 'user123',
        format: 'json',
        data: { documents: [], history: [] },
      });

      expect(exportData).toBeDefined();

      await platform.gdpr.processRequest(request.id, {
        status: 'completed',
        processedBy: 'admin',
      });

      const processed = await platform.gdpr.getRequest(request.id);
      expect(processed?.status).toBe('completed');
    });
  });

  describe('Privacy Controls', () => {
    it('should detect and classify sensitive data', async () => {
      await platform.privacy.updatePrivacySettings('org123', {
        dataClassification: 'confidential',
        encryptionRequired: true,
      });

      const detections = await platform.privacy.detectSensitiveData({
        documentId: 'doc123',
        content: 'Contact: john@example.com, SSN: 123-45-6789',
        organizationId: 'org123',
      });

      expect(detections.length).toBeGreaterThan(0);

      const classification = await platform.privacy.classifyData(
        'This contains confidential information'
      );
      expect(classification.classification).toBeDefined();
    });
  });

  describe('Retention Management', () => {
    it('should enforce retention policies', async () => {
      const policy = await platform.retention.createPolicy({
        organizationId: 'org123',
        name: 'Temp Files',
        resourceType: 'temp_files',
        retentionDays: 7,
        action: 'delete',
      });

      const execution = await platform.retention.executeRetention(policy.id);
      expect(execution.status).toBe('success');
    });
  });

  describe('Encryption', () => {
    it('should encrypt and decrypt data', async () => {
      const key = await platform.encryption.createKey({
        organizationId: 'org123',
        type: 'tenant',
      });

      const { ciphertext, iv, tag } = await platform.encryption.encrypt({
        keyId: key.id,
        data: Buffer.from('Sensitive data'),
      });

      const decrypted = await platform.encryption.decrypt({
        keyId: key.id,
        ciphertext,
        iv,
        tag,
      });

      expect(decrypted.toString()).toBe('Sensitive data');
    });
  });

  describe('Legal Hold', () => {
    it('should manage legal holds', async () => {
      const hold = await platform.legalHold.placeHold({
        organizationId: 'org123',
        name: 'Litigation Hold',
        createdBy: 'admin',
        resourceIds: ['doc1', 'doc2', 'doc3'],
        resourceType: 'document',
      });

      const isOnHold = await platform.legalHold.isResourceOnHold('doc1', 'org123');
      expect(isOnHold).toBe(true);

      await platform.legalHold.releaseHold({
        id: hold.id,
        releasedBy: 'admin',
      });

      const isStillOnHold = await platform.legalHold.isResourceOnHold('doc1', 'org123');
      expect(isStillOnHold).toBe(false);
    });
  });

  describe('Incident Management', () => {
    it('should track security incidents', async () => {
      const incident = await platform.incidents.createIncident({
        organizationId: 'org123',
        title: 'Unauthorized Access',
        description: 'Suspicious login detected',
        severity: 'high',
        category: 'security',
        affectedResources: ['user456'],
        reportedBy: 'system',
      });

      await platform.incidents.assignIncident(incident.id, 'security-team', 'admin');
      await platform.incidents.setRootCause(incident.id, 'Compromised credentials', 'analyst');
      await platform.incidents.setResolution(incident.id, 'Password reset and MFA enforced', 'admin');

      const stats = await platform.incidents.getStats('org123');
      expect(stats.totalIncidents).toBe(1);
    });
  });

  describe('Risk Management', () => {
    it('should manage risk register', async () => {
      await platform.risk.createRisk({
        organizationId: 'org123',
        title: 'Data Loss Risk',
        description: 'Inadequate backup procedures',
        category: 'operational',
        level: 'high',
        owner: 'ops-team',
        mitigation: 'Implement automated backups',
        reviewDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      });

      const riskRegister = await platform.risk.getRiskRegister('org123');
      expect(riskRegister.length).toBe(1);
      expect(riskRegister[0].level).toBe('high');
    });
  });

  describe('Policy Management', () => {
    it('should manage security policies', async () => {
      const policy = await platform.policies.createPolicy({
        organizationId: 'org123',
        type: 'security',
        name: 'MFA Policy',
        description: 'Multi-factor authentication required',
        content: 'All users must enable MFA.',
        effectiveDate: new Date(),
        reviewDate: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
        owner: 'security-team',
      });

      await platform.policies.approvePolicy(policy.id, 'ciso');

      const stats = await platform.policies.getStats('org123');
      expect(stats.totalPolicies).toBe(1);
    });
  });

  describe('Compliance Reporting', () => {
    it('should generate compliance reports', async () => {
      const report = await platform.reports.generateComplianceReport(
        'org123',
        { start: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000), end: new Date() },
        'admin'
      );

      expect(report.type).toBe('compliance');

      const status = await platform.reports.getComplianceStatus('org123');
      expect(status.overallScore).toBeGreaterThan(0);
    });
  });

  describe('Cross-Service Integration', () => {
    it('should handle complete compliance workflow', async () => {
      // 1. Record audit events
      await platform.audit.record({
        organizationId: 'org123',
        userId: 'user123',
        category: 'authentication',
        eventType: 'auth.login',
        resourceType: 'session',
      });

      // 2. Handle GDPR request
      const request = await platform.gdpr.requestDataAccess('user123', 'org123');
      await platform.gdpr.processRequest(request.id, {
        status: 'completed',
        processedBy: 'admin',
      });

      // 3. Detect sensitive data
      await platform.privacy.detectSensitiveData({
        documentId: 'doc123',
        content: 'Email: test@example.com',
        organizationId: 'org123',
      });

      // 4. Create retention policy
      await platform.retention.createPolicy({
        organizationId: 'org123',
        name: 'Audit Logs',
        resourceType: 'audit_logs',
        retentionDays: 2555,
        action: 'archive',
      });

      // 5. Place legal hold
      await platform.legalHold.placeHold({
        organizationId: 'org123',
        name: 'Investigation Hold',
        createdBy: 'admin',
        resourceIds: ['doc123'],
        resourceType: 'document',
      });

      // 6. Track incident
      await platform.incidents.createIncident({
        organizationId: 'org123',
        title: 'Security Event',
        description: 'Suspicious activity detected',
        severity: 'medium',
        category: 'security',
        affectedResources: [],
        reportedBy: 'system',
      });

      // 7. Identify risk
      await platform.risk.createRisk({
        organizationId: 'org123',
        title: 'Compliance Risk',
        description: 'Potential regulatory non-compliance',
        category: 'compliance',
        level: 'medium',
        owner: 'compliance-team',
        reviewDate: new Date(),
      });

      // 8. Create policy
      await platform.policies.createPolicy({
        organizationId: 'org123',
        type: 'security',
        name: 'Security Policy',
        description: 'Enterprise security policy',
        content: 'All users must comply.',
        effectiveDate: new Date(),
        reviewDate: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
        owner: 'admin',
      });

      // 9. Generate report
      await platform.reports.generateComplianceReport(
        'org123',
        { start: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000), end: new Date() },
        'admin'
      );

      // Verify all services have data
      const auditLogs = await platform.audit.query({ organizationId: 'org123' });
      expect(auditLogs.length).toBe(1);

      const gdprRequests = await platform.gdpr.getRequestsByOrganization('org123');
      expect(gdprRequests.length).toBe(1);

      const privacyReport = await platform.privacy.generatePrivacyReport('org123');
      expect(privacyReport.totalDetections).toBeGreaterThanOrEqual(0);

      const retentionStats = await platform.retention.getExecutionStats('org123');
      expect(retentionStats).toBeDefined();

      const activeHolds = await platform.legalHold.getActiveHolds('org123');
      expect(activeHolds.length).toBe(1);

      const incidentStats = await platform.incidents.getStats('org123');
      expect(incidentStats.totalIncidents).toBe(1);

      const riskStats = await platform.risk.getStats('org123');
      expect(riskStats.totalRisks).toBe(1);

      const policyStats = await platform.policies.getStats('org123');
      expect(policyStats.totalPolicies).toBe(1);

      const complianceStatus = await platform.reports.getComplianceStatus('org123');
      expect(complianceStatus.overallScore).toBeGreaterThan(0);
    });
  });
});
