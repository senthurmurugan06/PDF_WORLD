/**
 * Rule Engine
 *
 * Evaluates selection rules to adjust engine scores.
 */

import type {
  SelectionRule,
  SelectionContext,
  SelectionRuleResult,
} from './SelectionTypes';

// ── Selection Rules ─────────────────────────────────────────────

const SIMPLE_DOCUMENT_RULE: SelectionRule = {
  id: 'simple_document',
  name: 'Simple Document Rule',
  description: 'Prefer client engine for very simple documents',
  priority: 100,
  evaluate: (context: SelectionContext): SelectionRuleResult => {
    if (context.input.complexityResult.complexityScore <= 20) {
      const clientEngine = context.rankedEngines.find(
        (r) => r.engine.metadata.engineType === 'client',
      );
      if (clientEngine && clientEngine.engine.health.status === 'healthy') {
        return {
          triggered: true,
          action: 'boost',
          targetEngineId: clientEngine.engine.metadata.engineId,
          reason: 'Very simple document - client engine recommended',
          scoreAdjustment: 0.2,
        };
      }
    }
    return { triggered: false, action: 'select', reason: 'Rule not applicable' };
  },
};

const COMPLEX_DOCUMENT_RULE: SelectionRule = {
  id: 'complex_document',
  name: 'Complex Document Rule',
  description: 'Prefer local/cloud engines for complex documents',
  priority: 90,
  evaluate: (context: SelectionContext): SelectionRuleResult => {
    const score = context.input.complexityResult.complexityScore;
    if (score > 70) {
      const preferredEngine = context.rankedEngines.find(
        (r) =>
          r.engine.metadata.engineType === 'local' ||
          r.engine.metadata.engineType === 'cloud',
      );
      if (preferredEngine) {
        return {
          triggered: true,
          action: 'boost',
          targetEngineId: preferredEngine.engine.metadata.engineId,
          reason: 'Complex document - high-fidelity engine recommended',
          scoreAdjustment: 0.15,
        };
      }
    }
    return { triggered: false, action: 'select', reason: 'Rule not applicable' };
  },
};

const OCR_REQUIRED_RULE: SelectionRule = {
  id: 'ocr_required',
  name: 'OCR Required Rule',
  description: 'Prefer OCR-capable engines for scanned documents',
  priority: 95,
  evaluate: (context: SelectionContext): SelectionRuleResult => {
    if (context.input.documentAnalysis.features.scanned || context.input.documentAnalysis.features.hasOcrRequired) {
      const ocrEngine = context.rankedEngines.find(
        (r) => r.engine.capabilities.supportsOCR && r.engine.health.status === 'healthy',
      );
      if (ocrEngine) {
        return {
          triggered: true,
          action: 'boost',
          targetEngineId: ocrEngine.engine.metadata.engineId,
          reason: 'Scanned document - OCR engine required',
          scoreAdjustment: 0.25,
        };
      }
    }
    return { triggered: false, action: 'select', reason: 'Rule not applicable' };
  },
};

const HIGH_FIDELITY_RULE: SelectionRule = {
  id: 'high_fidelity',
  name: 'High Fidelity Rule',
  description: 'Prefer office rendering for high fidelity requirements',
  priority: 85,
  evaluate: (context: SelectionContext): SelectionRuleResult => {
    if (context.input.profile === 'high_quality' || context.input.profile === 'lossless') {
      const officeEngine = context.rankedEngines.find(
        (r) =>
          (r.engine.metadata.engineType === 'local' ||
            r.engine.metadata.engineType === 'enterprise') &&
          r.engine.health.status === 'healthy',
      );
      if (officeEngine) {
        return {
          triggered: true,
          action: 'boost',
          targetEngineId: officeEngine.engine.metadata.engineId,
          reason: 'High fidelity profile - office engine recommended',
          scoreAdjustment: 0.2,
        };
      }
    }
    return { triggered: false, action: 'select', reason: 'Rule not applicable' };
  },
};

const DEGRADED_ENGINE_RULE: SelectionRule = {
  id: 'degraded_engine',
  name: 'Degraded Engine Rule',
  description: 'Penalize degraded engines',
  priority: 80,
  evaluate: (context: SelectionContext): SelectionRuleResult => {
    const degradedEngines = context.rankedEngines.filter(
      (r) => r.engine.health.status === 'degraded',
    );

    if (degradedEngines.length > 0) {
      return {
        triggered: true,
        action: 'penalize',
        targetEngineId: degradedEngines[0].engine.metadata.engineId,
        reason: 'Engine health degraded - reducing score',
        scoreAdjustment: -0.3,
      };
    }
    return { triggered: false, action: 'select', reason: 'Rule not applicable' };
  },
};

const QUEUE_FULL_RULE: SelectionRule = {
  id: 'queue_full',
  name: 'Queue Full Rule',
  description: 'Penalize engines with full queues',
  priority: 75,
  evaluate: (context: SelectionContext): SelectionRuleResult => {
    const queueFullEngines = context.rankedEngines.filter(
      (r) => r.engine.performance.queueLength >= r.engine.performance.maximumConcurrentJobs,
    );

    if (queueFullEngines.length > 0) {
      return {
        triggered: true,
        action: 'penalize',
        targetEngineId: queueFullEngines[0].engine.metadata.engineId,
        reason: 'Engine queue full - reducing score',
        scoreAdjustment: -0.4,
      };
    }
    return { triggered: false, action: 'select', reason: 'Rule not applicable' };
  },
};

const OFFLINE_MODE_RULE: SelectionRule = {
  id: 'offline_mode',
  name: 'Offline Mode Rule',
  description: 'Exclude cloud engines when offline mode required',
  priority: 100,
  evaluate: (context: SelectionContext): SelectionRuleResult => {
    if (context.input.userPreferences?.preferOffline) {
      const cloudEngines = context.rankedEngines.filter(
        (r) =>
          r.engine.metadata.engineType === 'cloud' ||
          r.engine.metadata.engineType === 'enterprise',
      );

      if (cloudEngines.length > 0) {
        return {
          triggered: true,
          action: 'reject',
          targetEngineId: cloudEngines[0].engine.metadata.engineId,
          reason: 'Offline mode required - excluding cloud engines',
        };
      }
    }
    return { triggered: false, action: 'select', reason: 'Rule not applicable' };
  },
};

const ENCRYPTED_DOCUMENT_RULE: SelectionRule = {
  id: 'encrypted_document',
  name: 'Encrypted Document Rule',
  description: 'Prefer local engine for encrypted documents',
  priority: 88,
  evaluate: (context: SelectionContext): SelectionRuleResult => {
    if (context.input.documentAnalysis.features.passwordProtected) {
      const localEngine = context.rankedEngines.find(
        (r) =>
          r.engine.metadata.engineType === 'local' &&
          r.engine.capabilities.supportsPasswordProtectedFiles &&
          r.engine.health.status === 'healthy',
      );
      if (localEngine) {
        return {
          triggered: true,
          action: 'boost',
          targetEngineId: localEngine.engine.metadata.engineId,
          reason: 'Password-protected document - local engine recommended',
          scoreAdjustment: 0.15,
        };
      }
    }
    return { triggered: false, action: 'select', reason: 'Rule not applicable' };
  },
};

const DIGITAL_SIGNATURE_RULE: SelectionRule = {
  id: 'digital_signature',
  name: 'Digital Signature Rule',
  description: 'Prefer engines that preserve digital signatures',
  priority: 82,
  evaluate: (context: SelectionContext): SelectionRuleResult => {
    if (context.input.documentAnalysis.features.hasDigitalSignature) {
      const signatureEngine = context.rankedEngines.find(
        (r) =>
          r.engine.capabilities.supportsDigitalSignatures &&
          r.engine.health.status === 'healthy',
      );
      if (signatureEngine) {
        return {
          triggered: true,
          action: 'boost',
          targetEngineId: signatureEngine.engine.metadata.engineId,
          reason: 'Digital signature detected - preserving signature engine recommended',
          scoreAdjustment: 0.1,
        };
      }
    }
    return { triggered: false, action: 'select', reason: 'Rule not applicable' };
  },
};

// ── All Rules ───────────────────────────────────────────────────

const ALL_RULES: readonly SelectionRule[] = [
  SIMPLE_DOCUMENT_RULE,
  COMPLEX_DOCUMENT_RULE,
  OCR_REQUIRED_RULE,
  HIGH_FIDELITY_RULE,
  DEGRADED_ENGINE_RULE,
  QUEUE_FULL_RULE,
  OFFLINE_MODE_RULE,
  ENCRYPTED_DOCUMENT_RULE,
  DIGITAL_SIGNATURE_RULE,
];

// ── Rule Engine ─────────────────────────────────────────────────

export class RuleEngine {
  private rules: SelectionRule[];

  constructor(rules?: readonly SelectionRule[]) {
    this.rules = rules ? [...rules] : [...ALL_RULES];
    // Sort by priority (higher priority first)
    this.rules.sort((a, b) => b.priority - a.priority);
  }

  /**
   * Evaluate all rules against context
   */
  evaluate(context: SelectionContext): readonly SelectionRuleResult[] {
    const results: SelectionRuleResult[] = [];

    for (const rule of this.rules) {
      const result = rule.evaluate(context);
      if (result.triggered) {
        results.push(result);
      }
    }

    return results;
  }

  /**
   * Get rule adjustments for an engine
   */
  getAdjustmentsForEngine(
    engineId: string,
    results: readonly SelectionRuleResult[],
  ): { adjustment: number; reasons: readonly string[] } {
    let adjustment = 0;
    const reasons: string[] = [];

    for (const result of results) {
      if (result.targetEngineId === engineId && result.scoreAdjustment) {
        adjustment += result.scoreAdjustment;
        reasons.push(result.reason);
      }
    }

    return { adjustment, reasons };
  }

  /**
   * Check if engine should be rejected
   */
  isEngineRejected(
    engineId: string,
    results: readonly SelectionRuleResult[],
  ): { rejected: boolean; reason: string } {
    for (const result of results) {
      if (result.targetEngineId === engineId && result.action === 'reject') {
        return { rejected: true, reason: result.reason };
      }
    }
    return { rejected: false, reason: '' };
  }

  /**
   * Add custom rule
   */
  addRule(rule: SelectionRule): void {
    this.rules.push(rule);
    this.rules.sort((a, b) => b.priority - a.priority);
  }

  /**
   * Remove rule by ID
   */
  removeRule(ruleId: string): boolean {
    const index = this.rules.findIndex((r) => r.id === ruleId);
    if (index !== -1) {
      this.rules.splice(index, 1);
      return true;
    }
    return false;
  }

  /**
   * Get all rules
   */
  getRules(): readonly SelectionRule[] {
    return this.rules;
  }
}

// ── Singleton Instance ──────────────────────────────────────────

let defaultRuleEngine: RuleEngine | null = null;

export function getDefaultRuleEngine(): RuleEngine {
  if (!defaultRuleEngine) {
    defaultRuleEngine = new RuleEngine();
  }
  return defaultRuleEngine;
}

export function resetDefaultRuleEngine(): void {
  defaultRuleEngine = null;
}
