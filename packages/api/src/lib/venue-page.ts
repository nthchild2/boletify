/**
 * Public venue / organiser page (ORG-006): /o/{slug} and the embeddable
 * widget /embed/o/{slug}. Only published, upcoming events are listed.
 */

import { and, asc, eq, gt, inArray, min } from 'drizzle-orm';
import { db, events, organiserProfiles, ticketTiers } from '@boletify/db';

export type VenueEvent = {
  id: number;
  title: string;
  venueName: string;
  city: string;
  startDate: Date;
  coverImageUrl: string | null;
  /** Cheapest ticket in MXN cents, null if the event has no tiers yet. */
  fromPrice: number | null;
};

export type VenuePage = {
  organiserName: string;
  slug: string;
  bio: string | null;
  logoUrl: string | null;
  coverImageUrl: string | null;
  brandColor: string | null;
  events: VenueEvent[];
};

export async function getVenuePage(slug: string, now = new Date()): Promise<VenuePage | null> {
  const [profile] = await db
    .select({
      id: organiserProfiles.id,
      organiserName: organiserProfiles.organiserName,
      slug: organiserProfiles.slug,
      bio: organiserProfiles.bio,
      logoUrl: organiserProfiles.logoUrl,
      coverImageUrl: organiserProfiles.coverImageUrl,
      brandColor: organiserProfiles.brandColor,
    })
    .from(organiserProfiles)
    .where(eq(organiserProfiles.slug, slug.toLowerCase()))
    .limit(1);
  if (!profile) return null;

  const rows = await db
    .select({
      id: events.id,
      title: events.title,
      venueName: events.venueName,
      city: events.city,
      startDate: events.startDate,
      coverImageUrl: events.coverImageUrl,
    })
    .from(events)
    .where(and(eq(events.organiserId, profile.id), eq(events.status, 'published'), gt(events.startDate, now)))
    .orderBy(asc(events.startDate))
    .limit(50);

  const prices = rows.length
    ? await db
        .select({ eventId: ticketTiers.eventId, fromPrice: min(ticketTiers.price) })
        .from(ticketTiers)
        .where(inArray(ticketTiers.eventId, rows.map((r) => r.id)))
        .groupBy(ticketTiers.eventId)
    : [];
  const priceByEvent = new Map(prices.map((p) => [p.eventId, p.fromPrice]));

  const { id: _id, ...publicProfile } = profile;
  return {
    ...publicProfile,
    events: rows.map((r) => ({ ...r, fromPrice: priceByEvent.get(r.id) ?? null })),
  };
}

/** Text color that reads on top of the brand color (#RRGGBB). */
export function readableTextOn(hex: string): '#0B0B0F' | '#FFFFFF' {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return luminance > 0.4 ? '#0B0B0F' : '#FFFFFF';
}
