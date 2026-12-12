import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  getWebSocketProtocols,
  drainWebSocketQueue,
  getBackoffDelay,
} from '../useWebSocket';

const WSOpen = 1;
const WSClosed = 3;

class MockWebSocket {
  // Real WebSocket exposes these as static constants; the drain helper
  // compares against WebSocket.OPEN, so the mock must provide them.
  static OPEN = WSOpen;
  static CLOSED = WSClosed;
  constructor() {
    this.readyState = WSOpen;
    this._sent = [];
  }
  send(data) {
    this._sent.push(data);
    return 1;
  }
  close() {
    this.readyState = WSClosed;
  }
}

describe('useWebSocket helpers', () => {
  let WSSpy;

  beforeEach(() => {
    class LocalSpy extends MockWebSocket {
      constructor() {
        super();
        this._sent = [];
      }
      send(data) {
        this._sent.push(data);
        return 1;
      }
    }
    WSSpy = LocalSpy;
    globalThis.WebSocket = LocalSpy;
  });
  afterEach(() => {
    if (globalThis.WebSocket === WSSpy) {
      globalThis.WebSocket = MockWebSocket;
    }
    WSSpy = undefined;
  });

  it('should produce empty protocols for missing token', () => {
    expect(getWebSocketProtocols(null)).toEqual([]);
    expect(getWebSocketProtocols(undefined)).toEqual([]);
  });

  it('should produce trimmed protocol for valid token', () => {
    expect(getWebSocketProtocols('  bearer-1  ')).toEqual(['bearer-1']);
  });

  it('should drain an open socket queue fully', () => {
    const mock = new globalThis.WebSocket();
    const queue = ['{"a":1}', { b: 2 }, 'plain'];
    mock.readyState = 1; // OPEN (instance state, not class-level)
    const drained = drainWebSocketQueue(mock, queue);
    expect(drained).toBe(true);
    expect(queue.length).toBe(0);
    expect(mock._sent).toEqual(['{"a":1}', '{"b":2}', 'plain']);
  });

  it('should not drain when socket is not open', () => {
    const mock = new globalThis.WebSocket();
    mock.readyState = 3;
    const queue = ['ignore'];
    const drained = drainWebSocketQueue(mock, queue);
    expect(drained).toBe(false);
    expect(queue.length).toBe(1);
  });

  it('should cap backoff delay at MAX_DELAY', () => {
    for (let attempt = 0; attempt < 20; attempt++) {
      const delay = getBackoffDelay(attempt);
      expect(delay).toBeGreaterThanOrEqual(0);
      expect(delay).toBeLessThanOrEqual(30000);
    }
  });

  it('should grow roughly exponentially in early attempts', () => {
    const first = getBackoffDelay(0);
    const fifth = getBackoffDelay(5);
    expect(fifth).toBeGreaterThan(first);
  });

  it('should never return negative backoff', () => {
    for (let attempt = 0; attempt < 10; attempt++) {
      expect(getBackoffDelay(attempt)).toBeGreaterThanOrEqual(0);
    }
  });
});
