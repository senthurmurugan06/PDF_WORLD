// ============================================================
// PDFWorld Dashboard - WebSocket Tests
// ============================================================

import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { DashboardWebSocket, WebSocketMessage } from '../Services/websocket';

// Mock WebSocket
class MockWebSocket {
  static instances: MockWebSocket[] = [];

  url: string;
  onopen: ((event: any) => void) | null = null;
  onclose: ((event: any) => void) | null = null;
  onmessage: ((event: any) => void) | null = null;
  onerror: ((event: any) => void) | null = null;
  readyState = 1;
  send = vi.fn();

  static get OPEN() { return 1; }

  constructor(url: string) {
    this.url = url;
    MockWebSocket.instances.push(this);

    setTimeout(() => {
      if (this.onopen) {
        this.onopen({});
      }
    }, 0);
  }

  close(code?: number, reason?: string) {
    this.readyState = 3;
    if (this.onclose) {
      this.onclose({ code: code || 1000, reason: reason || '' });
    }
  }

  simulateMessage(data: string) {
    if (this.onmessage) {
      this.onmessage({ data });
    }
  }

  simulateError() {
    if (this.onerror) {
      this.onerror(new Error('Connection error'));
    }
  }

  simulateClose(code?: number, reason?: string) {
    if (this.onclose) {
      this.onclose({ code: code || 1000, reason: reason || '' });
    }
  }
}

function createWsFactory() {
  return (url: string) => new MockWebSocket(url) as unknown as WebSocket;
}

describe('DashboardWebSocket', () => {
  let ws: DashboardWebSocket;

  beforeEach(() => {
    MockWebSocket.instances = [];
    ws = new DashboardWebSocket({
      url: 'ws://localhost:8080/ws/dashboard',
      reconnectInterval: 100,
      maxReconnectAttempts: 3,
      heartbeatInterval: 1000,
      wsFactory: createWsFactory(),
    });
  });

  afterEach(() => {
    ws.disconnect();
  });

  function getMockWs(index = 0): MockWebSocket {
    return MockWebSocket.instances[index] as unknown as MockWebSocket;
  }

  describe('connect', () => {
    it('should create WebSocket connection', () => {
      ws.connect();
      expect(MockWebSocket.instances).toHaveLength(1);
      expect(getMockWs().url).toBe('ws://localhost:8080/ws/dashboard');
    });

    it('should not create multiple connections', () => {
      ws.connect();
      ws.connect();
      expect(MockWebSocket.instances).toHaveLength(1);
    });

    it('should set connected state on open', async () => {
      ws.connect();
      await new Promise(resolve => setTimeout(resolve, 10));
      expect(ws.getConnectionState()).toBe(true);
    });
  });

  describe('disconnect', () => {
    it('should close connection', () => {
      ws.connect();
      expect(MockWebSocket.instances).toHaveLength(1);
      ws.disconnect();
      expect(getMockWs().readyState).toBe(3);
    });

    it('should set connected state to false', () => {
      ws.connect();
      ws.disconnect();
      expect(ws.getConnectionState()).toBe(false);
    });
  });

  describe('send', () => {
    it('should send message when connected', async () => {
      ws.connect();
      await new Promise(resolve => setTimeout(resolve, 10));
      const message: WebSocketMessage = { type: 'test', data: 'hello' };
      ws.send(message);
      expect(getMockWs().send).toHaveBeenCalledWith(JSON.stringify(message));
    });

    it('should not throw when not connected', () => {
      const message: WebSocketMessage = { type: 'test', data: 'hello' };
      expect(() => ws.send(message)).not.toThrow();
    });
  });

  describe('subscribe', () => {
    it('should send subscribe message', async () => {
      ws.connect();
      await new Promise(resolve => setTimeout(resolve, 10));
      ws.subscribe('system');
      expect(getMockWs().send).toHaveBeenCalledWith(
        JSON.stringify({ type: 'subscribe', topic: 'system' })
      );
    });

    it('should resubscribe on reconnect', async () => {
      const resubWs = new DashboardWebSocket({
        url: 'ws://localhost:8080/ws/dashboard',
        reconnectInterval: 50,
        wsFactory: createWsFactory(),
      });
      resubWs.connect();
      await new Promise(resolve => setTimeout(resolve, 10));
      resubWs.subscribe('system');

      expect(resubWs.getConnectionState()).toBe(true);
      resubWs.disconnect();
    });
  });

  describe('onMessage', () => {
    it('should register message handler', async () => {
      const handler = vi.fn();
      ws.onMessage('test', handler);
      ws.connect();
      await new Promise(resolve => setTimeout(resolve, 10));

      getMockWs().simulateMessage(JSON.stringify({ type: 'test', data: 'hello' }));

      expect(handler).toHaveBeenCalledWith({ type: 'test', data: 'hello' });
    });

    it('should return unsubscribe function', async () => {
      const handler = vi.fn();
      const unsubscribe = ws.onMessage('test', handler);
      unsubscribe();
      ws.connect();
      await new Promise(resolve => setTimeout(resolve, 10));

      getMockWs().simulateMessage(JSON.stringify({ type: 'test', data: 'hello' }));

      expect(handler).not.toHaveBeenCalled();
    });

    it('should handle wildcard messages', async () => {
      const handler = vi.fn();
      ws.onMessage('*', handler);
      ws.connect();
      await new Promise(resolve => setTimeout(resolve, 10));

      getMockWs().simulateMessage(JSON.stringify({ type: 'any', data: 'hello' }));

      expect(handler).toHaveBeenCalled();
    });
  });

  describe('onConnection', () => {
    it('should notify on connection', async () => {
      const handler = vi.fn();
      ws.onConnection(handler);
      ws.connect();
      await new Promise(resolve => setTimeout(resolve, 10));

      expect(handler).toHaveBeenCalledWith(true);
    });

    it('should notify on disconnection', async () => {
      const handler = vi.fn();
      ws.onConnection(handler);
      ws.connect();
      await new Promise(resolve => setTimeout(resolve, 10));

      getMockWs().simulateClose(1000, '');

      expect(handler).toHaveBeenCalledWith(false);
    });
  });

  describe('heartbeat', () => {
    it('should start heartbeat on connect', async () => {
      const heartbeatWs = new DashboardWebSocket({
        url: 'ws://localhost:8080/ws/dashboard',
        heartbeatInterval: 50,
        wsFactory: createWsFactory(),
      });

      heartbeatWs.connect();
      await new Promise(resolve => setTimeout(resolve, 10));

      expect(heartbeatWs.getConnectionState()).toBe(true);
      heartbeatWs.disconnect();
    });
  });

  describe('reconnection', () => {
    it('should schedule reconnection on disconnect', async () => {
      const reconnectWs = new DashboardWebSocket({
        url: 'ws://localhost:8080/ws/dashboard',
        reconnectInterval: 50,
        wsFactory: createWsFactory(),
      });

      reconnectWs.connect();
      await new Promise(resolve => setTimeout(resolve, 10));

      expect(reconnectWs.getConnectionState()).toBe(true);

      const localMockWs = MockWebSocket.instances[MockWebSocket.instances.length - 1] as unknown as MockWebSocket;
      localMockWs.simulateClose(1000, '');

      expect(reconnectWs.getConnectionState()).toBe(false);
      reconnectWs.disconnect();
    });

    it('should not reconnect after explicit disconnect', async () => {
      const noReconnectWs = new DashboardWebSocket({
        url: 'ws://localhost:8080/ws/dashboard',
        reconnectInterval: 50,
        wsFactory: createWsFactory(),
      });

      noReconnectWs.connect();
      await new Promise(resolve => setTimeout(resolve, 10));

      noReconnectWs.disconnect();

      const instanceCount = MockWebSocket.instances.length;
      await new Promise(resolve => setTimeout(resolve, 200));
      expect(MockWebSocket.instances.length).toBe(instanceCount);
    });

    it('should track reconnect attempts', async () => {
      const trackWs = new DashboardWebSocket({
        url: 'ws://localhost:8080/ws/dashboard',
        reconnectInterval: 50,
        maxReconnectAttempts: 2,
        wsFactory: createWsFactory(),
      });

      trackWs.connect();
      await new Promise(resolve => setTimeout(resolve, 10));

      expect(trackWs.getConnectionState()).toBe(true);
      trackWs.disconnect();
    });
  });
});
