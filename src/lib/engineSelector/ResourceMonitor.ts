/**
 * Resource Monitor
 *
 * Monitors system resources and engine load for informed selection decisions.
 */

import type {
  SystemResources,
  EngineRegistration,
} from './SelectionTypes';

// ── Resource Monitor ────────────────────────────────────────────

export class ResourceMonitor {
  private cachedResources: SystemResources | null = null;
  private cacheTimestamp: Date | null = null;
  private cacheTtlMs = 5000; // 5 seconds

  /**
   * Get current system resources
   */
  async getSystemResources(): Promise<SystemResources> {
    // Return cached if fresh
    if (this.cachedResources && this.cacheTimestamp) {
      const age = Date.now() - this.cacheTimestamp.getTime();
      if (age < this.cacheTtlMs) {
        return this.cachedResources;
      }
    }

    // Collect fresh resources
    const resources = await this.collectResources();
    this.cachedResources = resources;
    this.cacheTimestamp = new Date();

    return resources;
  }

  /**
   * Get synchronous system resources (uses cache or defaults)
   */
  getSystemResourcesSync(): SystemResources {
    if (this.cachedResources) {
      return this.cachedResources;
    }
    return this.getDefaultResources();
  }

  /**
   * Calculate engine load score (0-1, lower is better)
   */
  calculateEngineLoad(
    engine: EngineRegistration,
    resources: SystemResources,
  ): number {
    let load = 0;

    // Queue length impact
    const queueRatio = engine.performance.queueLength / Math.max(engine.performance.maximumConcurrentJobs, 1);
    load += Math.min(queueRatio, 1) * 0.4;

    // Memory pressure
    const memoryUsage = resources.availableMemoryMB / Math.max(resources.totalMemoryMB, 1);
    load += (1 - memoryUsage) * 0.3;

    // CPU pressure
    load += resources.cpuUsage * 0.2;

    // Active jobs relative to capacity
    const jobRatio = resources.activeJobs / Math.max(resources.maxConcurrentJobs, 1);
    load += Math.min(jobRatio, 1) * 0.1;

    return Math.min(Math.max(load, 0), 1);
  }

  /**
   * Check if system has enough resources for engine
   */
  hasEnoughResources(
    engine: EngineRegistration,
    resources: SystemResources,
    requiredMemoryMB: number,
  ): boolean {
    // Check memory
    if (resources.availableMemoryMB < requiredMemoryMB) {
      return false;
    }

    // Check concurrent jobs
    if (resources.activeJobs >= resources.maxConcurrentJobs) {
      return false;
    }

    // Check engine capacity
    if (engine.performance.queueLength >= engine.performance.maximumConcurrentJobs) {
      return false;
    }

    return true;
  }

  /**
   * Get resource pressure level
   */
  getResourcePressure(resources: SystemResources): 'low' | 'medium' | 'high' | 'critical' {
    const memoryPressure = 1 - (resources.availableMemoryMB / Math.max(resources.totalMemoryMB, 1));
    const cpuPressure = resources.cpuUsage;
    const jobPressure = resources.activeJobs / Math.max(resources.maxConcurrentJobs, 1);

    const avgPressure = (memoryPressure + cpuPressure + jobPressure) / 3;

    if (avgPressure > 0.9) return 'critical';
    if (avgPressure > 0.7) return 'high';
    if (avgPressure > 0.4) return 'medium';
    return 'low';
  }

  /**
   * Estimate memory requirement for document
   */
  estimateMemoryRequirement(
    fileSize: number,
    pageCount: number,
    hasImages: boolean,
    hasTables: boolean,
  ): number {
    let baseMemory = 64; // Base 64MB

    // File size contribution
    baseMemory += (fileSize / (1024 * 1024)) * 0.5;

    // Page count contribution
    baseMemory += pageCount * 0.5;

    // Image processing overhead
    if (hasImages) baseMemory += 128;

    // Table processing overhead
    if (hasTables) baseMemory += 64;

    return Math.round(baseMemory);
  }

  /**
   * Collect actual system resources (simulated)
   */
  private async collectResources(): Promise<SystemResources> {
    // In production, this would query actual system resources
    // For now, return simulated values
    return this.getDefaultResources();
  }

  /**
   * Get default resource values
   */
  private getDefaultResources(): SystemResources {
    return {
      availableMemoryMB: 2048,
      totalMemoryMB: 4096,
      cpuUsage: 0.3,
      activeJobs: 0,
      maxConcurrentJobs: 4,
      timestamp: new Date(),
    };
  }

  /**
   * Clear cached resources
   */
  clearCache(): void {
    this.cachedResources = null;
    this.cacheTimestamp = null;
  }

  /**
   * Set cache TTL
   */
  setCacheTtl(ms: number): void {
    this.cacheTtlMs = ms;
  }
}

// ── Singleton Instance ──────────────────────────────────────────

let defaultResourceMonitor: ResourceMonitor | null = null;

export function getDefaultResourceMonitor(): ResourceMonitor {
  if (!defaultResourceMonitor) {
    defaultResourceMonitor = new ResourceMonitor();
  }
  return defaultResourceMonitor;
}

export function resetDefaultResourceMonitor(): void {
  defaultResourceMonitor = null;
}
