import { describe, it, expect } from 'vitest';
import { useAegisStore } from '../useAegisStore';

describe('useAegisStore advanced scenarios', () => {
  it('should keep telemetry defaults stable across updates', () => {
    const store = useAegisStore.getState();
    store.setTelemetry({ gaze_anomaly: true, hands_visible: 2 });
    const t = useAegisStore.getState().telemetry;
    expect(t.gaze_anomaly).toBe(true);
    expect(t.hands_visible).toBe(2);
    expect(t.pose).toEqual({ pitch: 0, yaw: 0, roll: 0 });
    expect(t.status).toBe('ok');
  });

  it('should cap risk event history at 500 entries', () => {
    const store = useAegisStore.getState();
    for (let i = 0; i < 510; i++) {
      store.addRiskEvent({ type: 'synthetic', detail: String(i) });
    }
    const events = useAegisStore.getState().riskEvents;
    expect(events.length).toBe(500);
    expect(events[0].detail).toBe('10');
    expect(events[499].detail).toBe('509');
  });

  it('should record session metadata with each risk event', () => {
    const store = useAegisStore.getState();
    store.setSessionId('meta-session');
    store.tickSession();
    store.tickSession();
    store.addRiskEvent({ type: 'test-event' });
    const events = useAegisStore.getState().riskEvents;
    const last = events[events.length - 1];
    expect(last.sessionSec).toBe(2);
    expect(last.id).toBeTruthy();
    expect(last.ts).toBeTruthy();
  });

  it('should not flip lockdown at exactly 40 and should fire below 40', () => {
    const store = useAegisStore.getState();
    store.setServerIntegrityScore(40);
    expect(useAegisStore.getState().strictMandatoryLockdown).toBe(false);
    store.setServerIntegrityScore(35);
    expect(useAegisStore.getState().strictMandatoryLockdown).toBe(true);
    expect(useAegisStore.getState().integrityScore).toBe(35);
  });

  it('should clamp non-finite server scores and reopen at 100', () => {
    const store = useAegisStore.getState();
    store.setServerIntegrityScore(NaN);
    expect(useAegisStore.getState().integrityScore).toBe(0);
    store.setServerIntegrityScore(135);
    expect(useAegisStore.getState().integrityScore).toBe(100);
    store.setServerIntegrityScore(100);
    expect(useAegisStore.getState().strictMandatoryLockdown).toBe(false);
  });
});
