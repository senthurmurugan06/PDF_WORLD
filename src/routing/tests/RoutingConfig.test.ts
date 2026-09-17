import { describe, it, expect } from 'vitest'
import {
  createRoutingConfig,
  getModeConfig,
  mergeRoutingConfig,
  DEFAULT_ROUTING_CONFIG,
  DEFAULT_ROUTING_WEIGHTS,
  DEFAULT_ENGINE_PRIORITIES,
} from '../RoutingConfig'

describe('RoutingConfig', () => {
  it('exports default config', () => {
    expect(DEFAULT_ROUTING_CONFIG).toBeDefined()
    expect(DEFAULT_ROUTING_CONFIG.mode).toBe('automatic')
    expect(DEFAULT_ROUTING_CONFIG.defaultEngine).toBe('libreoffice')
    expect(DEFAULT_ROUTING_CONFIG.fallbackEngine).toBe('browser')
    expect(DEFAULT_ROUTING_CONFIG.similarityThreshold).toBe(0.85)
    expect(DEFAULT_ROUTING_CONFIG.enableFallback).toBe(true)
  })

  it('exports default weights', () => {
    expect(DEFAULT_ROUTING_WEIGHTS).toBeDefined()
    expect(DEFAULT_ROUTING_WEIGHTS.capability).toBe(0.25)
    expect(DEFAULT_ROUTING_WEIGHTS.similarity).toBe(0.30)
    expect(DEFAULT_ROUTING_WEIGHTS.performance).toBe(0.15)
    expect(DEFAULT_ROUTING_WEIGHTS.availability).toBe(0.15)
    expect(DEFAULT_ROUTING_WEIGHTS.benchmark).toBe(0.10)
    expect(DEFAULT_ROUTING_WEIGHTS.load).toBe(0.05)
  })

  it('exports default engine priorities', () => {
    expect(DEFAULT_ENGINE_PRIORITIES).toBeDefined()
    expect(DEFAULT_ENGINE_PRIORITIES.length).toBeGreaterThan(0)
  })

  it('creates config with defaults', () => {
    const config = createRoutingConfig()

    expect(config.mode).toBe('automatic')
    expect(config.defaultEngine).toBe('libreoffice')
    expect(config.weights).toEqual(DEFAULT_ROUTING_WEIGHTS)
  })

  it('creates config with overrides', () => {
    const config = createRoutingConfig({
      mode: 'quality_priority',
      similarityThreshold: 0.95,
    })

    expect(config.mode).toBe('quality_priority')
    expect(config.similarityThreshold).toBe(0.95)
    expect(config.defaultEngine).toBe('libreoffice') // Default preserved
  })

  it('creates config with weight overrides', () => {
    const config = createRoutingConfig({
      weights: { similarity: 0.5 },
    })

    expect(config.weights.similarity).toBe(0.5)
    expect(config.weights.capability).toBe(0.25) // Default preserved
  })

  it('gets mode config for quality_priority', () => {
    const modeConfig = getModeConfig('quality_priority')

    expect(modeConfig.mode).toBe('quality_priority')
    expect(modeConfig.similarityThreshold).toBe(0.95)
    expect(modeConfig.weights?.similarity).toBe(0.45)
  })

  it('gets mode config for speed_priority', () => {
    const modeConfig = getModeConfig('speed_priority')

    expect(modeConfig.mode).toBe('speed_priority')
    expect(modeConfig.similarityThreshold).toBe(0.75)
    expect(modeConfig.maximumRuntimeMs).toBe(30000)
    expect(modeConfig.weights?.performance).toBe(0.40)
  })

  it('gets mode config for offline_only', () => {
    const modeConfig = getModeConfig('offline_only')

    expect(modeConfig.mode).toBe('offline_only')
    expect(modeConfig.defaultEngine).toBe('browser')
    expect(modeConfig.weights?.availability).toBe(0.40)
  })

  it('gets mode config for enterprise_quality', () => {
    const modeConfig = getModeConfig('enterprise_quality')

    expect(modeConfig.mode).toBe('enterprise_quality')
    expect(modeConfig.similarityThreshold).toBe(0.98)
    expect(modeConfig.weights?.similarity).toBe(0.50)
  })

  it('gets mode config for manual_override', () => {
    const modeConfig = getModeConfig('manual_override')

    expect(modeConfig.mode).toBe('manual_override')
    expect(modeConfig.minimumConfidence).toBe(1.0)
  })

  it('gets mode config for automatic', () => {
    const modeConfig = getModeConfig('automatic')

    expect(modeConfig.mode).toBe('automatic')
  })

  it('merges configs correctly', () => {
    const base = createRoutingConfig()
    const overrides = {
      similarityThreshold: 0.95,
      weights: { similarity: 0.5 },
    }

    const merged = mergeRoutingConfig(base, overrides)

    expect(merged.similarityThreshold).toBe(0.95)
    expect(merged.weights.similarity).toBe(0.5)
    expect(merged.weights.capability).toBe(0.25) // Base preserved
  })

  it('merges engine priorities', () => {
    const base = createRoutingConfig()
    const customPriorities = [
      { engineType: 'libreoffice' as const, priority: 1, weight: 1.2 },
    ]

    const merged = mergeRoutingConfig(base, { enginePriorities: customPriorities })

    expect(merged.enginePriorities).toEqual(customPriorities)
  })
})
