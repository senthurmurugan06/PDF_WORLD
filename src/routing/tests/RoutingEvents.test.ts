import { describe, it, expect, beforeEach, vi } from 'vitest'
import { RoutingEventEmitter } from '../RoutingEvents'

describe('RoutingEventEmitter', () => {
  let emitter: RoutingEventEmitter

  beforeEach(() => {
    emitter = new RoutingEventEmitter()
  })

  it('creates an emitter instance', () => {
    expect(emitter).toBeDefined()
  })

  it('emits and receives events', () => {
    const handler = vi.fn()
    emitter.on('RoutingStarted', handler)

    emitter.emitRoutingStarted('req-1', 'docx', 'word-to-pdf')

    expect(handler).toHaveBeenCalledOnce()
    const event = handler.mock.calls[0][0]
    expect(event.type).toBe('RoutingStarted')
    expect(event.requestId).toBe('req-1')
    expect(event.data?.documentType).toBe('docx')
  })

  it('supports multiple handlers for same event', () => {
    const handler1 = vi.fn()
    const handler2 = vi.fn()
    emitter.on('RoutingCompleted', handler1)
    emitter.on('RoutingCompleted', handler2)

    emitter.emitRoutingCompleted('req-1', 'LibreOffice', 0.95, 150)

    expect(handler1).toHaveBeenCalledOnce()
    expect(handler2).toHaveBeenCalledOnce()
  })

  it('returns unsubscribe function', () => {
    const handler = vi.fn()
    const unsubscribe = emitter.on('RoutingStarted', handler)

    unsubscribe()
    emitter.emitRoutingStarted('req-1', 'docx', 'word-to-pdf')

    expect(handler).not.toHaveBeenCalled()
  })

  it('supports onAll for all events', () => {
    const handler = vi.fn()
    const unsub = emitter.onAll(handler)

    emitter.emitRoutingStarted('req-1', 'docx', 'word-to-pdf')
    emitter.emitRoutingCompleted('req-1', 'LibreOffice', 0.95, 150)
    emitter.emitEngineSelected('req-1', 'engine-1', 'libreoffice', 0.95, ['reason'])

    expect(handler).toHaveBeenCalledTimes(3)

    unsub()
    emitter.emitRoutingStarted('req-2', 'docx', 'word-to-pdf')
    expect(handler).toHaveBeenCalledTimes(3)
  })

  it('counts handlers', () => {
    emitter.on('RoutingStarted', vi.fn())
    emitter.on('RoutingStarted', vi.fn())
    emitter.on('RoutingCompleted', vi.fn())

    expect(emitter.handlerCount('RoutingStarted')).toBe(2)
    expect(emitter.handlerCount('RoutingCompleted')).toBe(1)
    expect(emitter.handlerCount('EngineSelected')).toBe(0)
  })

  it('counts total handlers', () => {
    emitter.on('RoutingStarted', vi.fn())
    emitter.on('RoutingCompleted', vi.fn())
    emitter.onAll(vi.fn())

    expect(emitter.totalHandlerCount()).toBe(3)
  })

  it('clears all handlers', () => {
    emitter.on('RoutingStarted', vi.fn())
    emitter.on('RoutingCompleted', vi.fn())
    emitter.clear()

    expect(emitter.handlerCount('RoutingStarted')).toBe(0)
    expect(emitter.handlerCount('RoutingCompleted')).toBe(0)
    expect(emitter.totalHandlerCount()).toBe(0)
  })

  it('handles errors in event handlers gracefully', () => {
    const goodHandler = vi.fn()
    const badHandler = vi.fn(() => { throw new Error('handler error') })

    emitter.on('RoutingStarted', badHandler)
    emitter.on('RoutingStarted', goodHandler)

    emitter.emitRoutingStarted('req-1', 'docx', 'word-to-pdf')

    expect(goodHandler).toHaveBeenCalled()
    expect(badHandler).toHaveBeenCalled()
  })

  it('emits RoutingCompleted with correct data', () => {
    const handler = vi.fn()
    emitter.on('RoutingCompleted', handler)

    emitter.emitRoutingCompleted('req-1', 'LibreOffice', 0.95, 150)

    const event = handler.mock.calls[0][0]
    expect(event.data?.selectedEngine).toBe('LibreOffice')
    expect(event.data?.confidence).toBe(0.95)
    expect(event.data?.processingTimeMs).toBe(150)
  })

  it('emits EngineSelected with reasons', () => {
    const handler = vi.fn()
    emitter.on('EngineSelected', handler)

    emitter.emitEngineSelected('req-1', 'engine-1', 'libreoffice', 0.95, ['reason1', 'reason2'])

    const event = handler.mock.calls[0][0]
    expect(event.data?.engineId).toBe('engine-1')
    expect(event.data?.reasons).toEqual(['reason1', 'reason2'])
  })

  it('emits FallbackTriggered', () => {
    const handler = vi.fn()
    emitter.on('FallbackTriggered', handler)

    emitter.emitFallbackTriggered('req-1', 'Browser', 'LibreOffice', 'Browser unavailable')

    const event = handler.mock.calls[0][0]
    expect(event.data?.fromEngine).toBe('Browser')
    expect(event.data?.toEngine).toBe('LibreOffice')
  })

  it('emits RoutingFailed with error', () => {
    const handler = vi.fn()
    emitter.on('RoutingFailed', handler)

    emitter.emitRoutingFailed('req-1', 'No engines available', [])

    const event = handler.mock.calls[0][0]
    expect(event.data?.error).toBe('No engines available')
  })

  it('emits ScoreCalculated with breakdown', () => {
    const handler = vi.fn()
    emitter.on('ScoreCalculated', handler)

    emitter.emitScoreCalculated('req-1', 'engine-1', 0.95, {
      capability: 0.9,
      similarity: 0.95,
      performance: 0.9,
    })

    const event = handler.mock.calls[0][0]
    expect(event.data?.engineId).toBe('engine-1')
    expect(event.data?.totalScore).toBe(0.95)
  })

  it('emits RuleApplied', () => {
    const handler = vi.fn()
    emitter.on('RuleApplied', handler)

    emitter.emitRuleApplied('req-1', 'rule-001', 'Simple DOCX to Browser', 'Browser')

    const event = handler.mock.calls[0][0]
    expect(event.data?.ruleId).toBe('rule-001')
    expect(event.data?.engine).toBe('Browser')
  })
})
