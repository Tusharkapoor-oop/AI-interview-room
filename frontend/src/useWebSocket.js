/**
 * useWebSocket.js — v2.1
 * Resilient WebSocket hook with auto-reconnect, exponential backoff with jitter,
 * bounded event queue, ping/pong keepalive with timeout detection, and auth token refresh.
 */
import { useEffect, useRef, useState, useCallback } from 'react';

const MAX_QUEUE_SIZE = 500;
const MAX_RECONNECT_ATTEMPTS = 10;
const BASE_DELAY = 1000;
const MAX_DELAY = 30000;
const PING_INTERVAL = 30000;
const PONG_TIMEOUT = 10000;
const REFRESH_INTERVAL = 5 * 60 * 1000;

/** @param {string | null | undefined} token */
export function getWebSocketProtocols(token) {
  const protocol = typeof token === 'string' ? token.trim() : '';
  return protocol ? [protocol] : [];
}

/**
 * @param {WebSocket} ws
 * @param {unknown[]} queue
 */
export function drainWebSocketQueue(ws, queue) {
  if (ws.readyState !== WebSocket.OPEN) return false;

  while (queue.length > 0) {
    const data = queue[0];
    try {
      ws.send(typeof data === 'string' ? data : JSON.stringify(data));
    } catch {
      return false;
    }
    queue.shift();
  }

  return true;
}

/** @param {number} attempt */
export function getBackoffDelay(attempt) {
  const exponential = Math.min(MAX_DELAY, BASE_DELAY * Math.pow(2, attempt));
  const jitter = exponential * 0.3 * Math.random();
  return Math.min(MAX_DELAY, Math.round(exponential + jitter));
}

/**
 * @param {string | null} url
 * @param {((data: any) => void) | null} onMessage
 * @param {{ connect?: boolean }} [options] — pass { connect: false } to defer
 *   connecting (e.g. /ws/recruiter before a sessionId exists) instead of
 *   pointing the hook at a placeholder URL.
 */
export function useWebSocket(url, onMessage, options = {}) {
  const shouldConnect = options.connect !== false && typeof url === 'string' && url.length > 0;
  const wsRef = useRef(/** @type {WebSocket | null} */ (null));
  const reconnectAttempt = useRef(0);
  const reconnectTimer = useRef(/** @type {ReturnType<typeof setTimeout> | null} */ (null));
  const refreshTimer = useRef(/** @type {ReturnType<typeof setInterval> | null} */ (null));
  const heartbeatTimer = useRef(/** @type {ReturnType<typeof setInterval> | null} */ (null));
  const pongTimeoutTimer = useRef(/** @type {ReturnType<typeof setTimeout> | null} */ (null));
  const [status, setStatus] = useState(/** @type {'disconnected' | 'connecting' | 'connected' | 'failed'} */ ('disconnected'));
  const onMessageRef = useRef(onMessage);
  const eventQueueRef = useRef(/** @type {unknown[]} */ ([]));

  const drainQueue = useCallback(() => {
    const ws = wsRef.current;
    if (!ws) return;
    if (!drainWebSocketQueue(ws, eventQueueRef.current)) ws.close();
  }, []);

  const connectRef = useRef(/** @type {(() => void) | null} */ (null));

  const connect = useCallback(() => {
    if (!shouldConnect) return;
    if (wsRef.current?.readyState === WebSocket.OPEN ||
        wsRef.current?.readyState === WebSocket.CONNECTING) return;

    setStatus('connecting');
    const token = localStorage.getItem('access_token');
    const protocols = getWebSocketProtocols(token);
    const ws = protocols.length > 0 ? new WebSocket(url, protocols) : new WebSocket(url);
    wsRef.current = ws;

    ws.onopen = () => {
      if (wsRef.current !== ws) return;
      setStatus('connected');
      reconnectAttempt.current = 0;
      drainQueue();
    };

    ws.onmessage = (event) => {
      if (wsRef.current !== ws) return;
      try {
        const data = JSON.parse(event.data);
        if (data.type === 'pong') {
          // Any frame proves liveness — clear the kill timer BEFORE the
          // early return so healthy sockets aren't force-closed ~40s in.
          if (pongTimeoutTimer.current) {
            clearTimeout(pongTimeoutTimer.current);
            pongTimeoutTimer.current = null;
          }
          return;
        }
        onMessageRef.current?.(data);
        if (pongTimeoutTimer.current) {
          clearTimeout(pongTimeoutTimer.current);
          pongTimeoutTimer.current = null;
        }
      } catch {
        // Ignore malformed messages
      }
    };

    const scheduleReconnect = () => {
      const delay = getBackoffDelay(reconnectAttempt.current);
      reconnectAttempt.current++;
      reconnectTimer.current = setTimeout(() => connectRef.current?.(), delay);
    };

    ws.onclose = (event) => {
      if (wsRef.current !== ws) return;
      wsRef.current = null;
      setStatus('disconnected');
      if (pongTimeoutTimer.current) {
        clearTimeout(pongTimeoutTimer.current);
        pongTimeoutTimer.current = null;
      }
      if (event.code === 4003) return;
      if (reconnectAttempt.current >= MAX_RECONNECT_ATTEMPTS) {
        setStatus('failed');
        return;
      }
      scheduleReconnect();
    };

    ws.onerror = () => {
      if (wsRef.current === ws) ws.close();
    };
  }, [url, drainQueue, shouldConnect]);

  useEffect(() => {
    connectRef.current = connect;
  });

  useEffect(() => {
    onMessageRef.current = onMessage;
  }, [onMessage]);

  useEffect(() => {
    connectRef.current?.();

    refreshTimer.current = setInterval(async () => {
      try {
        const currentRefresh = localStorage.getItem('refresh_token');
        if (!currentRefresh) return; // nothing to refresh with
        const res = await fetch('/api/v1/auth/refresh', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refresh_token: currentRefresh }),
        });
        if (res.ok) {
          const data = await res.json();
          if (data.access_token) localStorage.setItem('access_token', data.access_token);
          // Persist the ROTATED refresh token — the backend invalidates the
          // presented one (jti), so keeping the old value breaks the session
          // at the next refresh.
          if (data.refresh_token) localStorage.setItem('refresh_token', data.refresh_token);
        }
      } catch {
        // Ignore refresh errors
      }
    }, REFRESH_INTERVAL);

    heartbeatTimer.current = setInterval(() => {
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        try {
          wsRef.current.send(JSON.stringify({ type: 'ping', ts: Date.now() }));
          pongTimeoutTimer.current = setTimeout(() => {
            wsRef.current?.close();
          }, PONG_TIMEOUT);
        } catch {
          wsRef.current?.close();
        }
      }
    }, PING_INTERVAL);

    return () => {
      if (reconnectTimer.current !== null) clearTimeout(reconnectTimer.current);
      if (refreshTimer.current !== null) clearInterval(refreshTimer.current);
      if (heartbeatTimer.current !== null) clearInterval(heartbeatTimer.current);
      if (pongTimeoutTimer.current) clearTimeout(pongTimeoutTimer.current);
      const ws = wsRef.current;
      wsRef.current = null;
      ws?.close();
    };
  }, [connect]);

  const send = useCallback(/** @param {unknown} data */ (data) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(typeof data === 'string' ? data : JSON.stringify(data));
    } else {
      const q = eventQueueRef.current;
      if (q.length < MAX_QUEUE_SIZE) {
        q.push(data);
      }
    }
  }, []);

  return { send, status };
}
