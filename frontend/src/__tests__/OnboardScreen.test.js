import { describe, expect, it } from 'vitest';
import { getCheckDetail } from '../diagnosticDetails';

describe('diagnostic card details', () => {
  const screenCheck = { id: 'screen', detail: 'Desktop stream captured' };

  it('reports that the desktop stream was not captured when screen share fails', () => {
    expect(getCheckDetail(screenCheck, 'fail')).toBe('Desktop stream not captured');
  });

  it('preserves the captured detail when screen share passes', () => {
    expect(getCheckDetail(screenCheck, 'pass')).toBe('Desktop stream captured');
  });
});
