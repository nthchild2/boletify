import { describe, expect, it } from "vitest";
import { cleanAnalyticsUrl } from "./analytics-url";

const base = "https://boletify-web.vercel.app";

describe("cleanAnalyticsUrl", () => {
  it("drops the access key and the order number from ticket links", () => {
    expect(cleanAnalyticsUrl(`${base}/tickets/BOL-JC8BQBYG?k=abc123`)).toBe(`${base}/tickets/[orderNumber]`);
  });
  it("drops the magic-link token but keeps the page", () => {
    expect(cleanAnalyticsUrl(`${base}/tickets/acceso?token=secret`)).toBe(`${base}/tickets/acceso`);
  });
  it("hides order numbers", () => {
    expect(cleanAnalyticsUrl(`${base}/order/BOL-JC8BQBYG?status=paid#top`)).toBe(`${base}/order/[orderNumber]`);
  });
  it("leaves public pages alone, without query or hash", () => {
    expect(cleanAnalyticsUrl(`${base}/events/evt_123?utm_source=ig`)).toBe(`${base}/events/evt_123`);
    expect(cleanAnalyticsUrl(`${base}/tickets`)).toBe(`${base}/tickets`);
    expect(cleanAnalyticsUrl(`${base}/`)).toBe(`${base}/`);
  });
});
