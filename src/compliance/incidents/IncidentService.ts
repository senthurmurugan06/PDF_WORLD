// ============================================================
// PDFWorld Compliance - Incident Management Service
// ============================================================

import { v4 as uuidv4 } from 'uuid';
import {
  SecurityIncident,
  IncidentSeverity,
  IncidentStatus,
  IncidentTimelineEntry,
} from '../types';

export class IncidentService {
  private incidents: Map<string, SecurityIncident> = new Map();

  async createIncident(params: {
    organizationId: string;
    title: string;
    description: string;
    severity: IncidentSeverity;
    category: string;
    affectedResources: string[];
    reportedBy: string;
  }): Promise<SecurityIncident> {
    const id = uuidv4();

    const incident: SecurityIncident = {
      id,
      organizationId: params.organizationId,
      title: params.title,
      description: params.description,
      severity: params.severity,
      status: 'open',
      category: params.category,
      affectedResources: params.affectedResources,
      reportedBy: params.reportedBy,
      timeline: [
        {
          id: uuidv4(),
          timestamp: new Date(),
          action: 'Incident created',
          performedBy: params.reportedBy,
        },
      ],
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    this.incidents.set(id, incident);
    return incident;
  }

  async getIncident(id: string): Promise<SecurityIncident | undefined> {
    return this.incidents.get(id);
  }

  async getIncidentsByOrganization(organizationId: string): Promise<SecurityIncident[]> {
    return Array.from(this.incidents.values()).filter(
      (i) => i.organizationId === organizationId
    );
  }

  async getIncidentsByStatus(
    organizationId: string,
    status: IncidentStatus
  ): Promise<SecurityIncident[]> {
    return Array.from(this.incidents.values()).filter(
      (i) => i.organizationId === organizationId && i.status === status
    );
  }

  async getIncidentsBySeverity(
    organizationId: string,
    severity: IncidentSeverity
  ): Promise<SecurityIncident[]> {
    return Array.from(this.incidents.values()).filter(
      (i) => i.organizationId === organizationId && i.severity === severity
    );
  }

  async updateIncidentStatus(
    id: string,
    status: IncidentStatus,
    performedBy: string
  ): Promise<SecurityIncident | undefined> {
    const incident = this.incidents.get(id);
    if (!incident) return undefined;

    incident.status = status;
    incident.updatedAt = new Date();

    if (status === 'resolved') {
      incident.resolvedAt = new Date();
    }

    await this.addTimelineEntry({
      incidentId: id,
      action: `Status changed to ${status}`,
      performedBy,
    });

    return incident;
  }

  async assignIncident(
    id: string,
    assignedTo: string,
    performedBy: string
  ): Promise<SecurityIncident | undefined> {
    const incident = this.incidents.get(id);
    if (!incident) return undefined;

    incident.assignedTo = assignedTo;
    incident.updatedAt = new Date();

    await this.addTimelineEntry({
      incidentId: id,
      action: `Assigned to ${assignedTo}`,
      performedBy,
    });

    return incident;
  }

  async setRootCause(
    id: string,
    rootCause: string,
    performedBy: string
  ): Promise<SecurityIncident | undefined> {
    const incident = this.incidents.get(id);
    if (!incident) return undefined;

    incident.rootCause = rootCause;
    incident.updatedAt = new Date();

    await this.addTimelineEntry({
      incidentId: id,
      action: 'Root cause identified',
      performedBy,
      details: { rootCause },
    });

    return incident;
  }

  async setResolution(
    id: string,
    resolution: string,
    performedBy: string
  ): Promise<SecurityIncident | undefined> {
    const incident = this.incidents.get(id);
    if (!incident) return undefined;

    incident.resolution = resolution;
    incident.status = 'resolved';
    incident.resolvedAt = new Date();
    incident.updatedAt = new Date();

    await this.addTimelineEntry({
      incidentId: id,
      action: 'Incident resolved',
      performedBy,
      details: { resolution },
    });

    return incident;
  }

  async setLessonsLearned(
    id: string,
    lessonsLearned: string,
    performedBy: string
  ): Promise<SecurityIncident | undefined> {
    const incident = this.incidents.get(id);
    if (!incident) return undefined;

    incident.lessonsLearned = lessonsLearned;
    incident.updatedAt = new Date();

    await this.addTimelineEntry({
      incidentId: id,
      action: 'Lessons learned documented',
      performedBy,
      details: { lessonsLearned },
    });

    return incident;
  }

  async closeIncident(
    id: string,
    performedBy: string
  ): Promise<SecurityIncident | undefined> {
    const incident = this.incidents.get(id);
    if (!incident) return undefined;

    incident.status = 'closed';
    incident.updatedAt = new Date();

    await this.addTimelineEntry({
      incidentId: id,
      action: 'Incident closed',
      performedBy,
    });

    return incident;
  }

  async addTimelineEntry(params: {
    incidentId: string;
    action: string;
    performedBy: string;
    details?: Record<string, unknown>;
  }): Promise<void> {
    const incident = this.incidents.get(params.incidentId);
    if (!incident) return;

    const entry: IncidentTimelineEntry = {
      id: uuidv4(),
      timestamp: new Date(),
      action: params.action,
      performedBy: params.performedBy,
      details: params.details,
    };

    incident.timeline.push(entry);
    incident.updatedAt = new Date();
  }

  async getStats(organizationId: string): Promise<{
    totalIncidents: number;
    openIncidents: number;
    resolvedIncidents: number;
    bySeverity: Record<IncidentSeverity, number>;
    byStatus: Record<IncidentStatus, number>;
    averageResolutionTime: number;
  }> {
    const incidents = await this.getIncidentsByOrganization(organizationId);

    const bySeverity: Record<IncidentSeverity, number> = {
      low: 0,
      medium: 0,
      high: 0,
      critical: 0,
    };

    const byStatus: Record<IncidentStatus, number> = {
      open: 0,
      investigating: 0,
      contained: 0,
      resolved: 0,
      closed: 0,
    };

    let totalResolutionTime = 0;
    let resolvedCount = 0;

    for (const incident of incidents) {
      bySeverity[incident.severity]++;
      byStatus[incident.status]++;

      if (incident.resolvedAt) {
        totalResolutionTime += incident.resolvedAt.getTime() - incident.createdAt.getTime();
        resolvedCount++;
      }
    }

    return {
      totalIncidents: incidents.length,
      openIncidents: incidents.filter((i) => ['open', 'investigating'].includes(i.status)).length,
      resolvedIncidents: incidents.filter((i) => ['resolved', 'closed'].includes(i.status)).length,
      bySeverity,
      byStatus,
      averageResolutionTime: resolvedCount > 0 ? totalResolutionTime / resolvedCount : 0,
    };
  }

  async getTimeline(organizationId: string, days: number = 30): Promise<{
    date: string;
    incidents: number;
    resolved: number;
  }[]> {
    const incidents = await this.getIncidentsByOrganization(organizationId);
    const cutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

    const timelineMap = new Map<string, { incidents: number; resolved: number }>();

    for (const incident of incidents) {
      if (incident.createdAt < cutoff) continue;

      const dateKey = incident.createdAt.toISOString().slice(0, 10);
      const existing = timelineMap.get(dateKey) || { incidents: 0, resolved: 0 };

      existing.incidents++;
      if (incident.status === 'resolved' || incident.status === 'closed') {
        existing.resolved++;
      }

      timelineMap.set(dateKey, existing);
    }

    return Array.from(timelineMap.entries())
      .map(([date, data]) => ({ date, ...data }))
      .sort((a, b) => b.date.localeCompare(a.date));
  }
}

export const createIncidentService = (): IncidentService => {
  return new IncidentService();
};
