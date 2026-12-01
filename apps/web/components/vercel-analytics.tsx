"use client";

import { Analytics, type BeforeSendEvent } from "@vercel/analytics/next";
import { cleanAnalyticsUrl } from "../lib/analytics-url";

const beforeSend = (event: BeforeSendEvent) => ({ ...event, url: cleanAnalyticsUrl(event.url) });

/** Vercel Web Analytics (page views, no cookies); URLs are cleaned first (lib/analytics-url.ts). */
export function VercelAnalytics() {
  return <Analytics beforeSend={beforeSend} />;
}
