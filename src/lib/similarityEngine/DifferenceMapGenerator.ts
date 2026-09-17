/**
 * Difference Map Generator
 *
 * Generates visual difference maps for document comparison.
 */

import type {
  Difference,
  DifferenceMap,
  PageDifferenceMap,
  DifferenceRegion,
  HeatmapPoint,
  ChangeSummary,
  DifferenceType,
} from './SimilarityTypes';

// ── Difference Map Generator ────────────────────────────────────

export class DifferenceMapGenerator {
  /**
   * Generate difference map
   */
  generate(comparisonId: string, pageCount: number, differences: ReadonlyArray<Difference>): DifferenceMap {
    const pages = this.generatePageMaps(pageCount, differences);
    const changeSummary = this.generateChangeSummary(differences);

    return {
      mapId: `map-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
      comparisonId,
      pageCount,
      pages,
      changeSummary,
      generatedAt: new Date(),
    };
  }

  /**
   * Generate page maps
   */
  private generatePageMaps(pageCount: number, differences: ReadonlyArray<Difference>): ReadonlyArray<PageDifferenceMap> {
    const pages: PageDifferenceMap[] = [];

    for (let i = 1; i <= pageCount; i++) {
      const pageDiffs = differences.filter(d => d.page === i);
      const regions = this.generateRegions(pageDiffs);
      const heatmapData = this.generateHeatmap(regions);
      const severityScore = this.calculateSeverityScore(pageDiffs);

      pages.push({
        pageNumber: i,
        regions,
        heatmapData,
        differenceCount: pageDiffs.length,
        severityScore,
      });
    }

    return pages;
  }

  /**
   * Generate regions
   */
  private generateRegions(differences: ReadonlyArray<Difference>): ReadonlyArray<DifferenceRegion> {
    return differences
      .filter(d => d.position !== null)
      .map(d => ({
        regionId: `region-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
        boundingBox: d.position!,
        type: d.type,
        severity: d.severity,
        confidence: d.confidence,
      }));
  }

  /**
   * Generate heatmap
   */
  private generateHeatmap(regions: ReadonlyArray<DifferenceRegion>): ReadonlyArray<HeatmapPoint> {
    const points: HeatmapPoint[] = [];
    const gridSize = 10;

    for (let x = 0; x < gridSize; x++) {
      for (let y = 0; y < gridSize; y++) {
        const intensity = this.calculateIntensity(x, y, gridSize, regions);
        if (intensity > 0) {
          points.push({ x, y, intensity });
        }
      }
    }

    return points;
  }

  /**
   * Calculate intensity
   */
  private calculateIntensity(x: number, y: number, gridSize: number, regions: ReadonlyArray<DifferenceRegion>): number {
    let intensity = 0;
    const cellSize = 100 / gridSize;

    for (const region of regions) {
      const regionCenterX = region.boundingBox.x + region.boundingBox.width / 2;
      const regionCenterY = region.boundingBox.y + region.boundingBox.height / 2;
      const cellCenterX = (x + 0.5) * cellSize;
      const cellCenterY = (y + 0.5) * cellSize;

      const distance = Math.sqrt(
        Math.pow(regionCenterX - cellCenterX, 2) + Math.pow(regionCenterY - cellCenterY, 2)
      );

      if (distance < cellSize * 2) {
        intensity += (1 - distance / (cellSize * 2)) * this.getSeverityWeight(region.severity);
      }
    }

    return Math.min(1, intensity);
  }

  /**
   * Get severity weight
   */
  private getSeverityWeight(severity: string): number {
    switch (severity) {
      case 'critical': return 1.0;
      case 'error': return 0.75;
      case 'warning': return 0.5;
      case 'info': return 0.25;
      default: return 0;
    }
  }

  /**
   * Calculate severity score
   */
  private calculateSeverityScore(differences: ReadonlyArray<Difference>): number {
    if (differences.length === 0) return 0;
    let score = 0;
    for (const diff of differences) {
      score += this.getSeverityWeight(diff.severity);
    }
    return Math.min(1, score / differences.length);
  }

  /**
   * Generate change summary
   */
  private generateChangeSummary(differences: ReadonlyArray<Difference>): ChangeSummary {
    const changesByType: Record<DifferenceType, number> = {} as Record<DifferenceType, number>;
    const changesByPage: Map<number, number> = new Map();

    let criticalChanges = 0;
    let errorChanges = 0;
    let warningChanges = 0;
    let infoChanges = 0;

    for (const diff of differences) {
      // Count by type
      changesByType[diff.type] = (changesByType[diff.type] ?? 0) + 1;

      // Count by page
      if (diff.page !== null) {
        changesByPage.set(diff.page, (changesByPage.get(diff.page) ?? 0) + 1);
      }

      // Count by severity
      switch (diff.severity) {
        case 'critical': criticalChanges++; break;
        case 'error': errorChanges++; break;
        case 'warning': warningChanges++; break;
        case 'info': infoChanges++; break;
      }
    }

    return {
      totalChanges: differences.length,
      criticalChanges,
      errorChanges,
      warningChanges,
      infoChanges,
      changesByType,
      changesByPage: Array.from(changesByPage.entries())
        .map(([page, count]) => ({ page, count }))
        .sort((a, b) => a.page - b.page),
    };
  }
}
