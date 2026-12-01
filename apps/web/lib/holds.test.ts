import { beforeEach, describe, expect, it, vi } from 'vitest';

import { SWEEP_INTERVAL_MS, sweepStaleHoldsAfterResponse } from './holds';

const { after, releaseStaleHoldsSafely } = vi.hoisted(() => ({
  after: vi.fn(),
  releaseStaleHoldsSafely: vi.fn(async () => 0),
}));
vi.mock('next/server', () => ({ after }));
vi.mock('@boletify/api/checkout', () => ({ releaseStaleHoldsSafely }));

describe('sweepStaleHoldsAfterResponse', () => {
  beforeEach(() => {
    after.mockReset();
    releaseStaleHoldsSafely.mockClear();
  });

  it('sweeps every event once, after the response, at most once per interval', async () => {
    const t0 = 1_000_000_000_000;
    sweepStaleHoldsAfterResponse(t0);
    sweepStaleHoldsAfterResponse(t0 + 1);
    sweepStaleHoldsAfterResponse(t0 + SWEEP_INTERVAL_MS - 1);
    expect(after).toHaveBeenCalledTimes(1);
    expect(releaseStaleHoldsSafely).not.toHaveBeenCalled(); // not before the response

    await after.mock.calls[0][0]();
    expect(releaseStaleHoldsSafely).toHaveBeenCalledWith(); // no eventId: all events

    sweepStaleHoldsAfterResponse(t0 + SWEEP_INTERVAL_MS);
    expect(after).toHaveBeenCalledTimes(2);
  });
});
