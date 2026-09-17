// ============================================================
// Memory Optimizer
// Streaming processing, canvas reuse, image cache,
// memory cleanup, GC hints, large file optimization
// ============================================================

export interface MemoryStats {
  readonly usedJSHeapSize: number
  readonly totalJSHeapSize: number
  readonly jsHeapSizeLimit: number
  readonly canvasPoolSize: number
  readonly imageCacheSize: number
}

interface CanvasPoolEntry {
  readonly canvas: HTMLCanvasElement
  readonly ctx: CanvasRenderingContext2D
  inUse: boolean
}

export class MemoryOptimizer {
  private readonly canvasPool: CanvasPoolEntry[] = []
  private readonly imageCache: Map<string, ImageBitmap | HTMLCanvasElement> = new Map()
  private readonly registeredCleanups: Array<() => void> = []
  private cleanupTimer: ReturnType<typeof setInterval> | null = null
  private readonly maxCacheSize: number
  private readonly maxCanvasPoolSize: number

  constructor(maxCacheSize = 50 * 1024 * 1024, maxCanvasPoolSize = 4) {
    this.maxCacheSize = maxCacheSize
    this.maxCanvasPoolSize = maxCanvasPoolSize
  }

  /**
   * Get or create a canvas from the pool
   */
  getCanvas(width: number, height: number): HTMLCanvasElement {
    const pooled = this.canvasPool.find((e) => !e.inUse && e.canvas.width >= width && e.canvas.height >= height)
    if (pooled) {
      pooled.inUse = true
      pooled.canvas.width = width
      pooled.canvas.height = height
      return pooled.canvas
    }

    const canvas = document.createElement("canvas")
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext("2d")!

    if (this.canvasPool.length < this.maxCanvasPoolSize) {
      this.canvasPool.push({ canvas, ctx, inUse: true })
    }

    return canvas
  }

  /**
   * Return a canvas to the pool
   */
  releaseCanvas(canvas: HTMLCanvasElement): void {
    const entry = this.canvasPool.find((e) => e.canvas === canvas)
    if (entry) {
      entry.inUse = false
      const ctx = entry.ctx
      ctx.clearRect(0, 0, canvas.width, canvas.height)
    }
  }

  /**
   * Cache an image for reuse
   */
  cacheImage(key: string, image: ImageBitmap | HTMLCanvasElement): void {
    const size = this.estimateImageSize(image)
    if (size > this.maxCacheSize) return

    this.evictIfNeeded(size)
    this.imageCache.set(key, image)
  }

  /**
   * Get cached image
   */
  getCachedImage(key: string): ImageBitmap | HTMLCanvasElement | undefined {
    return this.imageCache.get(key)
  }

  /**
   * Evict cache entries if needed
   */
  private evictIfNeeded(neededSpace: number): void {
    let currentSize = this.getImageCacheSize()
    const entries = Array.from(this.imageCache.entries())

    for (const [key, image] of entries) {
      if (currentSize + neededSpace <= this.maxCacheSize) break
      const size = this.estimateImageSize(image)
      this.imageCache.delete(key)
      currentSize -= size
    }
  }

  private estimateImageSize(image: ImageBitmap | HTMLCanvasElement): number {
    return image.width * image.height * 4
  }

  private getImageCacheSize(): number {
    let total = 0
    for (const image of this.imageCache.values()) {
      total += this.estimateImageSize(image)
    }
    return total
  }

  /**
   * Register cleanup function
   */
  registerCleanup(fn: () => void): void {
    this.registeredCleanups.push(fn)
  }

  /**
   * Run all cleanup functions
   */
  runCleanup(): void {
    for (const fn of this.registeredCleanups) {
      try { fn() } catch { /* ignore */ }
    }
    this.canvasPool.length = 0
    this.imageCache.clear()
  }

  /**
   * Start periodic cleanup
   */
  startPeriodicCleanup(intervalMs = 30000): void {
    this.stopPeriodicCleanup()
    this.cleanupTimer = setInterval(() => {
      this.runCleanup()
      this.suggestGC()
    }, intervalMs)
  }

  /**
   * Stop periodic cleanup
   */
  stopPeriodicCleanup(): void {
    if (this.cleanupTimer !== null) {
      clearInterval(this.cleanupTimer)
      this.cleanupTimer = null
    }
  }

  /**
   * Hint to browser to run GC
   */
  suggestGC(): void {
    if ("gc" in globalThis && typeof (globalThis as unknown as Record<string, unknown>).gc === "function") {
      try { ((globalThis as unknown as Record<string, () => void>).gc)() } catch { /* ignore */ }
    }
  }

  /**
   * Get memory stats
   */
  getStats(): MemoryStats {
    const perf = performance as unknown as Record<string, unknown>
    const memory = perf.memory as { usedJSHeapSize?: number; totalJSHeapSize?: number; jsHeapSizeLimit?: number } | undefined
    return {
      usedJSHeapSize: memory?.usedJSHeapSize || 0,
      totalJSHeapSize: memory?.totalJSHeapSize || 0,
      jsHeapSizeLimit: memory?.jsHeapSizeLimit || 0,
      canvasPoolSize: this.canvasPool.length,
      imageCacheSize: this.imageCache.size,
    }
  }

  /**
   * Check if memory pressure is high
   */
  isMemoryPressureHigh(): boolean {
    const stats = this.getStats()
    if (stats.jsHeapSizeLimit > 0) {
      return stats.usedJSHeapSize / stats.jsHeapSizeLimit > 0.85
    }
    return false
  }

  /**
   * Process items in batches to avoid memory spikes
   */
  async processBatch<T, R>(
    items: readonly T[],
    processor: (item: T) => R,
    batchSize = 10
  ): Promise<R[]> {
    const results: R[] = []
    for (let i = 0; i < items.length; i += batchSize) {
      const batch = items.slice(i, i + batchSize)
      for (const item of batch) {
        results.push(processor(item))
      }
      if (this.isMemoryPressureHigh()) {
        this.runCleanup()
        await new Promise((resolve) => setTimeout(resolve, 0))
      }
    }
    return results
  }

  /**
   * Dispose and clean up
   */
  dispose(): void {
    this.stopPeriodicCleanup()
    this.runCleanup()
  }
}
