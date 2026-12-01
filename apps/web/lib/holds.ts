import { after } from "next/server";
import { releaseStaleHoldsSafely } from "@boletify/api/checkout";

/** List pages sweep at most this often per server instance. */
export const SWEEP_INTERVAL_MS = 60_000;

let lastSweep = 0;

/**
 * Call from list pages and endpoints (home feed, /events, native app feed).
 * Once the response has been sent, returns tickets from expired checkout holds
 * across all events, so sold-out badges clear without waiting for someone to
 * open the event. One sweep covers every event, it's throttled per instance,
 * and running after the response keeps Stripe calls off the feed's latency.
 * Event and checkout pages release their own event's holds before reading.
 */
export function sweepStaleHoldsAfterResponse(now: number = Date.now()): void {
  if (now - lastSweep < SWEEP_INTERVAL_MS) return;
  lastSweep = now;
  after(async () => {
    await releaseStaleHoldsSafely();
  });
}
