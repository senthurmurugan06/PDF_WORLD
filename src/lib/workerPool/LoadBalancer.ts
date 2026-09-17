/**
 * Load Balancer
 *
 * Implements various load balancing strategies for worker allocation.
 */

import type {
  WorkerInfo,
  LoadBalancingStrategy,
  LoadBalancerConfig,
  WorkerAllocationRequest,
} from './WorkerTypes';
import { canAcceptJobs, calculateWorkerPriority } from './WorkerTypes';

// ── Load Balancer ───────────────────────────────────────────────

export class LoadBalancer {
  private config: LoadBalancerConfig;
  private roundRobinIndex: number = 0;

  constructor(config?: Partial<LoadBalancerConfig>) {
    this.config = {
      strategy: config?.strategy ?? 'least_loaded',
      weights: config?.weights,
      affinityRules: config?.affinityRules,
    };
  }

  /**
   * Select best worker from candidates
   */
  selectWorker(
    candidates: readonly WorkerInfo[],
    request: WorkerAllocationRequest,
  ): WorkerInfo | null {
    if (candidates.length === 0) return null;

    // Filter eligible workers
    const eligible = candidates.filter(w => this.isEligible(w, request));
    if (eligible.length === 0) return null;

    // Apply affinity rules
    const affinityFiltered = this.applyAffinityRules(eligible, request);

    // Apply strategy
    switch (this.config.strategy) {
      case 'least_loaded':
        return this.selectLeastLoaded(affinityFiltered);
      case 'round_robin':
        return this.selectRoundRobin(affinityFiltered);
      case 'weighted_round_robin':
        return this.selectWeightedRoundRobin(affinityFiltered);
      case 'least_busy':
        return this.selectLeastBusy(affinityFiltered);
      case 'fastest_worker':
        return this.selectFastestWorker(affinityFiltered);
      case 'capability_optimized':
        return this.selectCapabilityOptimized(affinityFiltered, request);
      case 'priority_based':
        return this.selectPriorityBased(affinityFiltered);
      default:
        return this.selectLeastLoaded(affinityFiltered);
    }
  }

  /**
   * Select multiple workers
   */
  selectWorkers(
    candidates: readonly WorkerInfo[],
    request: WorkerAllocationRequest,
    count: number,
  ): readonly WorkerInfo[] {
    const selected: WorkerInfo[] = [];
    const remaining = [...candidates];

    for (let i = 0; i < count && remaining.length > 0; i++) {
      const worker = this.selectWorker(remaining, request);
      if (worker) {
        selected.push(worker);
        remaining.splice(remaining.indexOf(worker), 1);
      }
    }

    return selected;
  }

  /**
   * Update config
   */
  updateConfig(config: Partial<LoadBalancerConfig>): void {
    this.config = { ...this.config, ...config };
  }

  /**
   * Get current strategy
   */
  getStrategy(): LoadBalancingStrategy {
    return this.config.strategy;
  }

  /**
   * Set strategy
   */
  setStrategy(strategy: LoadBalancingStrategy): void {
    this.config = { ...this.config, strategy };
  }

  /**
   * Reset round robin index
   */
  resetRoundRobin(): void {
    this.roundRobinIndex = 0;
  }

  private isEligible(worker: WorkerInfo, request: WorkerAllocationRequest): boolean {
    // Check basic eligibility
    if (!canAcceptJobs(worker)) return false;

    // Check operation support
    if (!worker.supportedOperations.includes(request.operation)) return false;

    // Check capabilities
    if (request.requiredCapabilities && request.requiredCapabilities.length > 0) {
      const hasCapabilities = request.requiredCapabilities.every(cap =>
        worker.capabilities.includes(cap),
      );
      if (!hasCapabilities) return false;
    }

    // Check worker type preference
    if (request.preferredWorkerType && worker.workerType !== request.preferredWorkerType) {
      // Still eligible but lower priority
    }

    // Check engine preference
    if (request.preferredEngine && worker.engine !== request.preferredEngine) {
      // Still eligible but lower priority
    }

    return true;
  }

  private applyAffinityRules(
    workers: readonly WorkerInfo[],
    request: WorkerAllocationRequest,
  ): readonly WorkerInfo[] {
    if (!this.config.affinityRules || !request.affinityKey) {
      return workers;
    }

    const rule = this.config.affinityRules.find(r => r.key === request.affinityKey);
    if (!rule) return workers;

    return workers.filter(w => !rule.avoidedWorkers.includes(w.workerId));
  }

  private selectLeastLoaded(workers: readonly WorkerInfo[]): WorkerInfo | null {
    if (workers.length === 0) return null;

    return workers.reduce((best, current) =>
      current.currentLoad < best.currentLoad ? current : best,
    );
  }

  private selectRoundRobin(workers: readonly WorkerInfo[]): WorkerInfo | null {
    if (workers.length === 0) return null;

    const index = this.roundRobinIndex % workers.length;
    this.roundRobinIndex = (this.roundRobinIndex + 1) % workers.length;
    return workers[index];
  }

  private selectWeightedRoundRobin(workers: readonly WorkerInfo[]): WorkerInfo | null {
    if (workers.length === 0) return null;

    // Calculate weights based on worker type
    const weights = workers.map(w => {
      const typeWeight = this.config.weights?.get(w.workerType) ?? 1;
      return typeWeight * (100 - w.currentLoad) / 100;
    });

    const totalWeight = weights.reduce((sum, w) => sum + w, 0);
    if (totalWeight === 0) return this.selectRoundRobin(workers);

    let random = Math.random() * totalWeight;
    for (let i = 0; i < workers.length; i++) {
      random -= weights[i];
      if (random <= 0) {
        return workers[i];
      }
    }

    return workers[workers.length - 1];
  }

  private selectLeastBusy(workers: readonly WorkerInfo[]): WorkerInfo | null {
    if (workers.length === 0) return null;

    return workers.reduce((best, current) => {
      const currentJobs = current.currentJobId ? 1 : 0;
      const bestJobs = best.currentJobId ? 1 : 0;
      return currentJobs < bestJobs ? current : best;
    });
  }

  private selectFastestWorker(workers: readonly WorkerInfo[]): WorkerInfo | null {
    if (workers.length === 0) return null;

    // Use health score as a proxy for speed
    return workers.reduce((best, current) =>
      current.healthScore > best.healthScore ? current : best,
    );
  }

  private selectCapabilityOptimized(
    workers: readonly WorkerInfo[],
    request: WorkerAllocationRequest,
  ): WorkerInfo | null {
    if (workers.length === 0) return null;

    // Score based on capability match
    const scored = workers.map(w => ({
      worker: w,
      score: this.calculateCapabilityScore(w, request),
    }));

    scored.sort((a, b) => b.score - a.score);
    return scored[0].worker;
  }

  private selectPriorityBased(workers: readonly WorkerInfo[]): WorkerInfo | null {
    if (workers.length === 0) return null;

    return workers.reduce((best, current) => {
      const currentPriority = calculateWorkerPriority(current);
      const bestPriority = calculateWorkerPriority(best);
      return currentPriority > bestPriority ? current : best;
    });
  }

  private calculateCapabilityScore(
    worker: WorkerInfo,
    request: WorkerAllocationRequest,
  ): number {
    let score = 0;

    // Base score from health and load
    score += (worker.healthScore / 100) * 40;
    score += ((100 - worker.currentLoad) / 100) * 30;

    // Bonus for preferred worker type
    if (request.preferredWorkerType && worker.workerType === request.preferredWorkerType) {
      score += 15;
    }

    // Bonus for preferred engine
    if (request.preferredEngine && worker.engine === request.preferredEngine) {
      score += 15;
    }

    return score;
  }
}

// ── Load Balancer Factory ───────────────────────────────────────

/**
 * Create load balancer with default config
 */
export function createLoadBalancer(
  strategy: LoadBalancingStrategy = 'least_loaded',
): LoadBalancer {
  return new LoadBalancer({ strategy });
}

/**
 * Create load balancer with custom weights
 */
export function createWeightedLoadBalancer(
  weights: Map<string, number>,
): LoadBalancer {
  const loadBalancerWeights = new Map();
  for (const [key, value] of weights) {
    loadBalancerWeights.set(key, value);
  }

  return new LoadBalancer({
    strategy: 'weighted_round_robin',
    weights: loadBalancerWeights,
  });
}
