/**
 * Engine Health
 *
 * Health monitoring and status management for registered engines.
 */

import type {
  EngineHealth,
  EngineHealthStatus,
  EngineRegistration,
} from './RegistryTypes';

// ── Create Health Status ────────────────────────────────────────

export function createHealthStatus(
  status: EngineHealthStatus = 'healthy',
): EngineHealth {
  const now = new Date();
  return {
    status,
    lastChecked: now,
    lastHealthy: status === 'healthy' ? now : null,
    uptime: 0,
    errorCount: 0,
    warningCount: 0,
    lastError: null,
  };
}

// ── Update Health Status ────────────────────────────────────────

export function updateHealthStatus(
  current: EngineHealth,
  newStatus: EngineHealthStatus,
  error?: string,
): EngineHealth {
  const now = new Date();
  const uptime = current.uptime + (now.getTime() - current.lastChecked.getTime()) / 1000;

  return {
    ...current,
    status: newStatus,
    lastChecked: now,
    lastHealthy: newStatus === 'healthy' ? now : current.lastHealthy,
    uptime: Math.round(uptime),
    errorCount: newStatus === 'unavailable' ? current.errorCount + 1 : current.errorCount,
    warningCount: newStatus === 'degraded' ? current.warningCount + 1 : current.warningCount,
    lastError: error || (newStatus === 'unavailable' ? error || current.lastError : current.lastError),
  };
}

// ── Health Check ────────────────────────────────────────────────

export function performHealthCheck(registration: EngineRegistration): {
  isHealthy: boolean;
  issues: readonly string[];
  recommendations: readonly string[];
} {
  const issues: string[] = [];
  const recommendations: string[] = [];

  // Check health status
  if (registration.health.status !== 'healthy') {
    issues.push(`Engine status is ${registration.health.status}`);
  }

  // Check error rate
  if (registration.health.errorCount > 10) {
    issues.push(`High error count: ${registration.health.errorCount}`);
    recommendations.push('Consider restarting the engine');
  }

  // Check uptime
  if (registration.health.uptime < 60) {
    issues.push('Engine recently started');
    recommendations.push('Monitor for stability issues');
  }

  // Check performance
  if (registration.performance.failureRate > 0.1) {
    issues.push(`High failure rate: ${(registration.performance.failureRate * 100).toFixed(1)}%`);
    recommendations.push('Review engine configuration');
  }

  // Check quality
  if (registration.quality.averageLayoutFidelity < 0.7) {
    issues.push(`Low layout fidelity: ${(registration.quality.averageLayoutFidelity * 100).toFixed(1)}%`);
    recommendations.push('Consider using alternative engine for complex layouts');
  }

  return {
    isHealthy: issues.length === 0,
    issues,
    recommendations,
  };
}

// ── Get Health Summary ──────────────────────────────────────────

export function getHealthSummary(engines: readonly EngineRegistration[]): {
  total: number;
  healthy: number;
  degraded: number;
  unavailable: number;
  maintenance: number;
  disabled: number;
  healthRate: number;
} {
  const summary = {
    total: engines.length,
    healthy: 0,
    degraded: 0,
    unavailable: 0,
    maintenance: 0,
    disabled: 0,
    healthRate: 0,
  };

  for (const engine of engines) {
    switch (engine.health.status) {
      case 'healthy':
        summary.healthy++;
        break;
      case 'degraded':
        summary.degraded++;
        break;
      case 'unavailable':
        summary.unavailable++;
        break;
      case 'maintenance':
        summary.maintenance++;
        break;
      case 'disabled':
        summary.disabled++;
        break;
      case 'busy':
        summary.healthy++; // Busy is still operational
        break;
    }
  }

  summary.healthRate = summary.total > 0 ? summary.healthy / summary.total : 0;

  return summary;
}

// ── Is Engine Available ─────────────────────────────────────────

export function isEngineAvailable(registration: EngineRegistration): boolean {
  return (
    registration.metadata.enabled &&
    registration.health.status !== 'unavailable' &&
    registration.health.status !== 'maintenance' &&
    registration.health.status !== 'disabled'
  );
}

// ── Get Engine Downtime ─────────────────────────────────────────

export function getEngineDowntime(registration: EngineRegistration): number {
  if (registration.health.status === 'healthy') {
    return 0;
  }

  const lastHealthy = registration.health.lastHealthy;
  if (!lastHealthy) {
    return registration.health.uptime;
  }

  return Math.round((Date.now() - lastHealthy.getTime()) / 1000);
}

// ── Reset Health Stats ──────────────────────────────────────────

export function resetHealthStats(registration: EngineRegistration): EngineRegistration {
  return {
    ...registration,
    health: {
      ...registration.health,
      errorCount: 0,
      warningCount: 0,
      lastError: null,
    },
  };
}
