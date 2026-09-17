/**
 * Profile Manager
 *
 * Manages conversion profiles and their weights.
 */

import type {
  ConversionProfile,
  ProfileWeights,
  SelectionConfig,
} from './SelectionTypes';
import { DEFAULT_PROFILES, DEFAULT_SELECTION_CONFIG } from './SelectionTypes';

// ── Profile Manager ─────────────────────────────────────────────

export class ProfileManager {
  private profiles: Map<ConversionProfile, ProfileWeights>;
  private customWeights: ProfileWeights | null = null;

  constructor() {
    this.profiles = new Map(Object.entries(DEFAULT_PROFILES) as [ConversionProfile, ProfileWeights][]);
  }

  /**
   * Get weights for a conversion profile
   */
  getWeights(profile: ConversionProfile): ProfileWeights {
    if (profile === 'custom' && this.customWeights) {
      return this.customWeights;
    }
    return this.profiles.get(profile) || DEFAULT_PROFILES.balanced;
  }

  /**
   * Set custom weights for 'custom' profile
   */
  setCustomWeights(weights: ProfileWeights): void {
    this.customWeights = this.normalizeWeights(weights);
  }

  /**
   * Get all available profiles
   */
  getAvailableProfiles(): readonly ConversionProfile[] {
    return Array.from(this.profiles.keys());
  }

  /**
   * Check if profile exists
   */
  hasProfile(profile: ConversionProfile): boolean {
    return this.profiles.has(profile);
  }

  /**
   * Add or update a profile
   */
  setProfile(profile: ConversionProfile, weights: ProfileWeights): void {
    this.profiles.set(profile, this.normalizeWeights(weights));
  }

  /**
   * Remove a custom profile (reset to default)
   */
  removeProfile(profile: ConversionProfile): boolean {
    if (profile === 'custom') {
      this.customWeights = null;
      return true;
    }
    return this.profiles.delete(profile);
  }

  /**
   * Get recommended profile based on complexity
   */
  getRecommendedProfile(complexityScore: number): ConversionProfile {
    if (complexityScore <= 20) return 'fast';
    if (complexityScore <= 40) return 'balanced';
    if (complexityScore <= 70) return 'high_quality';
    if (complexityScore <= 90) return 'enterprise';
    return 'lossless';
  }

  /**
   * Normalize weights to sum to 1
   */
  private normalizeWeights(weights: ProfileWeights): ProfileWeights {
    const total =
      weights.layoutFidelity +
      weights.conversionAccuracy +
      weights.processingSpeed +
      weights.currentLoad +
      weights.engineHealth +
      weights.memoryUsage +
      weights.queueLength;

    if (total === 0) return DEFAULT_PROFILES.balanced;

    return {
      layoutFidelity: weights.layoutFidelity / total,
      conversionAccuracy: weights.conversionAccuracy / total,
      processingSpeed: weights.processingSpeed / total,
      currentLoad: weights.currentLoad / total,
      engineHealth: weights.engineHealth / total,
      memoryUsage: weights.memoryUsage / total,
      queueLength: weights.queueLength / total,
    };
  }

  /**
   * Merge weights with overrides
   */
  mergeWeights(base: ProfileWeights, overrides: Partial<ProfileWeights>): ProfileWeights {
    return this.normalizeWeights({
      ...base,
      ...overrides,
    });
  }

  /**
   * Get profile description
   */
  getProfileDescription(profile: ConversionProfile): string {
    const descriptions: Record<ConversionProfile, string> = {
      fast: 'Optimized for speed. Prefers fastest available engine.',
      balanced: 'Balances speed and quality for general use.',
      high_quality: 'Optimized for highest fidelity output.',
      enterprise: 'Enterprise-grade with full feature support.',
      lossless: 'Maximum quality, no compromise on fidelity.',
      custom: 'Custom weights defined by administrator.',
    };
    return descriptions[profile];
  }

  /**
   * Get default configuration
   */
  getDefaultConfig(): SelectionConfig {
    return { ...DEFAULT_SELECTION_CONFIG };
  }
}

// ── Singleton Instance ──────────────────────────────────────────

let defaultProfileManager: ProfileManager | null = null;

export function getDefaultProfileManager(): ProfileManager {
  if (!defaultProfileManager) {
    defaultProfileManager = new ProfileManager();
  }
  return defaultProfileManager;
}

export function resetDefaultProfileManager(): void {
  defaultProfileManager = null;
}
