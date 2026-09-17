// ============================================================
// PDFWorld Performance - Query Optimizer
// ============================================================

import { QueryPlan, QuerySuggestion } from '../types';

export class QueryOptimizer {
  private queryPlans: Map<string, QueryPlan> = new Map();
  private indexSuggestions: Map<string, QuerySuggestion[]> = new Map();

  constructor() {
    this.initializeCommonIndexes();
  }

  private initializeCommonIndexes(): void {
    this.indexSuggestions.set('organizations', [
      { type: 'index', description: 'Index on slug for fast lookup', impact: 'high', sql: 'CREATE INDEX idx_org_slug ON organizations(slug)' },
      { type: 'index', description: 'Index on domain for domain lookup', impact: 'medium', sql: 'CREATE INDEX idx_org_domain ON organizations(domain)' },
    ]);

    this.indexSuggestions.set('users', [
      { type: 'index', description: 'Index on email for user lookup', impact: 'high', sql: 'CREATE INDEX idx_user_email ON users(email)' },
      { type: 'index', description: 'Index on organization_id for tenant queries', impact: 'high', sql: 'CREATE INDEX idx_user_org ON users(organization_id)' },
    ]);

    this.indexSuggestions.set('documents', [
      { type: 'index', description: 'Index on organization_id for tenant isolation', impact: 'high', sql: 'CREATE INDEX idx_doc_org ON documents(organization_id)' },
      { type: 'index', description: 'Index on workspace_id for workspace queries', impact: 'medium', sql: 'CREATE INDEX idx_doc_workspace ON documents(workspace_id)' },
    ]);

    this.indexSuggestions.set('audit_logs', [
      { type: 'index', description: 'Index on organization_id and timestamp', impact: 'high', sql: 'CREATE INDEX idx_audit_org_time ON audit_logs(organization_id, timestamp)' },
      { type: 'index', description: 'Index on user_id for user activity', impact: 'medium', sql: 'CREATE INDEX idx_audit_user ON audit_logs(user_id)' },
    ]);
  }

  async analyzeQuery(query: string): Promise<QueryPlan> {
    const plan: QueryPlan = {
      id: this.generateId(),
      query,
      executionTime: 0,
      rowsExamined: 0,
      rowsReturned: 0,
      indexesUsed: [],
      suggestions: [],
    };

    const suggestions = await this.generateSuggestions(query);
    plan.suggestions = suggestions;

    this.queryPlans.set(plan.id, plan);
    return plan;
  }

  async optimizeQuery(query: string): Promise<{ optimized: string; suggestions: QuerySuggestion[] }> {
    let optimized = query;
    const suggestions: QuerySuggestion[] = [];

    if (query.includes('SELECT *')) {
      optimized = optimized.replace('SELECT *', 'SELECT id, name, created_at');
      suggestions.push({
        type: 'rewrite',
        description: 'Avoid SELECT * in production queries',
        impact: 'medium',
      });
    }

    if (!query.includes('LIMIT') && query.includes('SELECT')) {
      optimized += ' LIMIT 1000';
      suggestions.push({
        type: 'rewrite',
        description: 'Add LIMIT clause to prevent large result sets',
        impact: 'high',
      });
    }

    if (query.includes('WHERE') && !query.includes('INDEX')) {
      suggestions.push({
        type: 'index',
        description: 'Consider adding indexes on WHERE clause columns',
        impact: 'high',
      });
    }

    if (query.includes('JOIN') && !query.includes('ON')) {
      suggestions.push({
        type: 'rewrite',
        description: 'Ensure JOIN conditions are properly defined',
        impact: 'high',
      });
    }

    return { optimized, suggestions };
  }

  async getIndexSuggestions(table: string): Promise<QuerySuggestion[]> {
    return this.indexSuggestions.get(table) || [];
  }

  async addIndexSuggestion(table: string, suggestion: QuerySuggestion): Promise<void> {
    const suggestions = this.indexSuggestions.get(table) || [];
    suggestions.push(suggestion);
    this.indexSuggestions.set(table, suggestions);
  }

  async getQueryPlans(): Promise<QueryPlan[]> {
    return Array.from(this.queryPlans.values());
  }

  async getSlowQueries(threshold: number = 1000): Promise<QueryPlan[]> {
    return Array.from(this.queryPlans.values())
      .filter((plan) => plan.executionTime > threshold)
      .sort((a, b) => b.executionTime - a.executionTime);
  }

  async getQueryStats(): Promise<{
    totalQueries: number;
    averageExecutionTime: number;
    slowQueries: number;
  }> {
    const plans = Array.from(this.queryPlans.values());
    const totalTime = plans.reduce((sum, p) => sum + p.executionTime, 0);

    return {
      totalQueries: plans.length,
      averageExecutionTime: plans.length > 0 ? totalTime / plans.length : 0,
      slowQueries: plans.filter((p) => p.executionTime > 1000).length,
    };
  }

  private async generateSuggestions(query: string): Promise<QuerySuggestion[]> {
    const suggestions: QuerySuggestion[] = [];

    if (query.includes('SELECT *')) {
      suggestions.push({
        type: 'rewrite',
        description: 'Avoid SELECT * - specify only needed columns',
        impact: 'medium',
      });
    }

    if (!query.includes('LIMIT') && query.includes('SELECT')) {
      suggestions.push({
        type: 'rewrite',
        description: 'Add LIMIT clause to prevent large result sets',
        impact: 'high',
      });
    }

    if (query.includes('WHERE') && query.includes('LIKE')) {
      suggestions.push({
        type: 'index',
        description: 'Consider full-text search for LIKE queries',
        impact: 'medium',
      });
    }

    if (query.includes('ORDER BY') && !query.includes('LIMIT')) {
      suggestions.push({
        type: 'rewrite',
        description: 'Add LIMIT when using ORDER BY for better performance',
        impact: 'medium',
      });
    }

    return suggestions;
  }

  private generateId(): string {
    return `query_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}

export const createQueryOptimizer = (): QueryOptimizer => {
  return new QueryOptimizer();
};
