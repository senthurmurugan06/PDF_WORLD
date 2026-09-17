/**
 * Resource Manager
 *
 * Manages CPU, memory, and other resources for executions.
 */

import type { ResourceAllocation } from './ExecutionTypes';

// ── Resource Manager ────────────────────────────────────────────

export class ResourceManager {
  private allocations: Map<string, ResourceAllocation> = new Map();
  private totalMemory: number;
  private usedMemory: number;
  private config: {
    defaultMemoryBytes: number;
    maxMemoryBytes: number;
    cpuReservationEnabled: boolean;
  };

  constructor(config?: Partial<{ defaultMemoryBytes: number; maxMemoryBytes: number; cpuReservationEnabled: boolean }>) {
    this.config = {
      defaultMemoryBytes: config?.defaultMemoryBytes ?? 256 * 1024 * 1024, // 256MB
      maxMemoryBytes: config?.maxMemoryBytes ?? 1024 * 1024 * 1024, // 1GB
      cpuReservationEnabled: config?.cpuReservationEnabled ?? true,
    };
    this.totalMemory = this.config.maxMemoryBytes;
    this.usedMemory = 0;
  }

  /**
   * Allocate resources
   */
  allocate(
    executionId: string,
    workerId: string | null,
    memoryBytes?: number
  ): ResourceAllocation | null {
    const requiredMemory = memoryBytes ?? this.config.defaultMemoryBytes;

    // Check if memory available
    if (this.usedMemory + requiredMemory > this.totalMemory) {
      return null;
    }

    const allocation: ResourceAllocation = {
      workerId,
      cpuReserved: this.config.cpuReservationEnabled,
      memoryReserved: true,
      memoryReservedBytes: requiredMemory,
      timeoutMs: 300000, // 5 minutes default
      temporaryResources: [],
    };

    this.allocations.set(executionId, allocation);
    this.usedMemory += requiredMemory;

    return allocation;
  }

  /**
   * Release resources
   */
  release(executionId: string): boolean {
    const allocation = this.allocations.get(executionId);
    if (!allocation) return false;

    this.usedMemory -= allocation.memoryReservedBytes;
    this.allocations.delete(executionId);

    return true;
  }

  /**
   * Get allocation
   */
  getAllocation(executionId: string): ResourceAllocation | null {
    return this.allocations.get(executionId) ?? null;
  }

  /**
   * Check if resources available
   */
  hasResourcesAvailable(memoryBytes?: number): boolean {
    const requiredMemory = memoryBytes ?? this.config.defaultMemoryBytes;
    return this.usedMemory + requiredMemory <= this.totalMemory;
  }

  /**
   * Get available memory
   */
  getAvailableMemory(): number {
    return this.totalMemory - this.usedMemory;
  }

  /**
   * Get used memory
   */
  getUsedMemory(): number {
    return this.usedMemory;
  }

  /**
   * Get total memory
   */
  getTotalMemory(): number {
    return this.totalMemory;
  }

  /**
   * Get resource utilization
   */
  getUtilization(): number {
    return this.totalMemory > 0 ? (this.usedMemory / this.totalMemory) * 100 : 0;
  }

  /**
   * Get allocation count
   */
  getAllocationCount(): number {
    return this.allocations.size;
  }

  /**
   * Clear all allocations
   */
  clearAllAllocations(): void {
    this.usedMemory = 0;
    this.allocations.clear();
  }

  /**
   * Add temporary resource
   */
  addTemporaryResource(executionId: string, resourcePath: string): boolean {
    const allocation = this.allocations.get(executionId);
    if (!allocation) return false;

    allocation.temporaryResources.push(resourcePath);
    return true;
  }

  /**
   * Get temporary resources
   */
  getTemporaryResources(executionId: string): readonly string[] {
    return this.allocations.get(executionId)?.temporaryResources ?? [];
  }

  /**
   * Clear temporary resources
   */
  clearTemporaryResources(executionId: string): void {
    const allocation = this.allocations.get(executionId);
    if (allocation) {
      (allocation as { temporaryResources: string[] }).temporaryResources = [];
    }
  }
}
