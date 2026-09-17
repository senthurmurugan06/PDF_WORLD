import { describe, it, expect, vi, beforeEach } from 'vitest';
import { LibreOfficeEventEmitter } from '../LibreOfficeEvents';

describe('LibreOfficeEventEmitter', () => {
  let emitter: LibreOfficeEventEmitter;

  beforeEach(() => {
    emitter = new LibreOfficeEventEmitter();
  });

  it('creates an emitter instance', () => {
    expect(emitter).toBeDefined();
  });

  it('emits and receives events', () => {
    const handler = vi.fn();
    emitter.on('AdapterConnected', handler);

    emitter.emitConnected('adapter-1', '24.2.3');

    expect(handler).toHaveBeenCalledOnce();
    const event = handler.mock.calls[0][0];
    expect(event.type).toBe('AdapterConnected');
    expect(event.adapterId).toBe('adapter-1');
    expect(event.data?.version).toBe('24.2.3');
  });

  it('supports multiple handlers for same event', () => {
    const handler1 = vi.fn();
    const handler2 = vi.fn();
    emitter.on('ConversionStarted', handler1);
    emitter.on('ConversionStarted', handler2);

    emitter.emitConversionStarted('adapter-1', 'job-123', 'docx');

    expect(handler1).toHaveBeenCalledOnce();
    expect(handler2).toHaveBeenCalledOnce();
  });

  it('returns unsubscribe function', () => {
    const handler = vi.fn();
    const unsubscribe = emitter.on('AdapterConnected', handler);

    unsubscribe();
    emitter.emitConnected('adapter-1');

    expect(handler).not.toHaveBeenCalled();
  });

  it('supports onAll for all events', () => {
    const handler = vi.fn();
    const unsub = emitter.onAll(handler);

    emitter.emitConnected('adapter-1');
    emitter.emitDisconnected('adapter-1');
    emitter.emitConversionStarted('adapter-1', 'job-1', 'docx');
    emitter.emitConversionCompleted('adapter-1', 'job-1', {
      requestTime: 0,
      uploadTime: 0,
      conversionTime: 0,
      downloadTime: 0,
      totalTime: 100,
      retryCount: 0,
      inputSize: 1000,
      outputSize: 5000,
    });
    emitter.emitConversionFailed('adapter-1', 'job-2', 'Error');

    expect(handler).toHaveBeenCalledTimes(5);

    unsub();
    emitter.emitConnected('adapter-2');
    expect(handler).toHaveBeenCalledTimes(5);
  });

  it('counts handlers', () => {
    emitter.on('AdapterConnected', vi.fn());
    emitter.on('AdapterConnected', vi.fn());
    emitter.on('AdapterDisconnected', vi.fn());

    expect(emitter.handlerCount('AdapterConnected')).toBe(2);
    expect(emitter.handlerCount('AdapterDisconnected')).toBe(1);
    expect(emitter.handlerCount('ConversionStarted')).toBe(0);
  });

  it('clears all handlers', () => {
    emitter.on('AdapterConnected', vi.fn());
    emitter.on('ConversionStarted', vi.fn());
    emitter.clear();

    expect(emitter.handlerCount('AdapterConnected')).toBe(0);
    expect(emitter.handlerCount('ConversionStarted')).toBe(0);
  });

  it('handles errors in event handlers gracefully', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const goodHandler = vi.fn();
    const badHandler = vi.fn(() => { throw new Error('handler error'); });

    emitter.on('AdapterConnected', badHandler);
    emitter.on('AdapterConnected', goodHandler);

    emitter.emitConnected('adapter-1');

    expect(goodHandler).toHaveBeenCalled();
    expect(badHandler).toHaveBeenCalled();
    errorSpy.mockRestore();
  });

  it('emits ConversionStarted with correct data', () => {
    const handler = vi.fn();
    emitter.on('ConversionStarted', handler);

    emitter.emitConversionStarted('adapter-1', 'job-123', 'docx');

    expect(handler.mock.calls[0][0].data).toEqual({ jobId: 'job-123', inputFormat: 'docx' });
  });

  it('emits ConversionCompleted with metrics', () => {
    const handler = vi.fn();
    emitter.on('ConversionCompleted', handler);

    const metrics = {
      requestTime: 100,
      uploadTime: 200,
      conversionTime: 500,
      downloadTime: 150,
      totalTime: 950,
      retryCount: 1,
      inputSize: 1024,
      outputSize: 5120,
    };

    emitter.emitConversionCompleted('adapter-1', 'job-123', metrics);

    const event = handler.mock.calls[0][0];
    expect(event.data?.jobId).toBe('job-123');
    expect(event.data?.totalTime).toBe(950);
  });

  it('emits ConversionFailed with error', () => {
    const handler = vi.fn();
    emitter.on('ConversionFailed', handler);

    emitter.emitConversionFailed('adapter-1', 'job-123', 'Conversion timed out');

    expect(handler.mock.calls[0][0].data).toEqual({
      jobId: 'job-123',
      error: 'Conversion timed out',
    });
  });

  it('emits RetryStarted', () => {
    const handler = vi.fn();
    emitter.on('RetryStarted', handler);

    emitter.emitRetryStarted('adapter-1', 2, 'timeout');

    expect(handler.mock.calls[0][0].data).toEqual({ attempt: 2, reason: 'timeout' });
  });

  it('emits HealthChanged', () => {
    const handler = vi.fn();
    emitter.on('HealthChanged', handler);

    emitter.emitHealthChanged('adapter-1', 'unknown', 'healthy');

    expect(handler.mock.calls[0][0].data).toEqual({ oldStatus: 'unknown', newStatus: 'healthy' });
  });

  it('emits CircuitBreakerOpened', () => {
    const handler = vi.fn();
    emitter.on('CircuitBreakerOpened', handler);

    emitter.emitCircuitBreakerOpened('adapter-1', 5);

    expect(handler.mock.calls[0][0].data).toEqual({ failures: 5 });
  });

  it('emits CircuitBreakerClosed', () => {
    const handler = vi.fn();
    emitter.on('CircuitBreakerClosed', handler);

    emitter.emitCircuitBreakerClosed('adapter-1');

    expect(handler.mock.calls[0][0].data).toBeUndefined();
  });
});
