import { NextResponse } from 'next/server';
import { getSql } from "../../../../lib/sql";
import { releaseStaleHoldsSafely } from "@boletify/api/checkout";

/**
 * GET /api/events/:id
 *
 * Returns a single published event by numeric ID or slug, with its
 * ticket tiers and aggregate sale data. The response shape is a superset
 * of the list endpoint — same base fields plus a `ticket_tiers` array.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
  const { id } = await params;
  const sql = getSql();

  // Accept both numeric IDs ("42") and slugs ("noche-indie-rock-2026-05-17-cdmx").
  // Use separate queries to avoid nesting sql`` tagged templates (unsupported by neon).
  const isNumeric = /^\d+$/.test(id);

  const rows = isNumeric
    ? await sql`
        SELECT
          e.id, e.title, e.slug, e.description,
          e.venue_name, e.venue_address, e.venue_map_url, e.city,
          e.genre_tags, e.status, e.start_date, e.end_date,
          e.cancelled_at, e.cover_image_url,
            op.organiser_name, op.logo_url AS organiser_logo_url,
          MIN(t.price)                AS min_price_cents,
          COALESCE(SUM(t.quantity), 0) AS total_quantity,
          COALESCE(SUM(t.sold), 0)     AS total_sold,
          MIN(t.sale_start_date)      AS sale_starts_at,
          MAX(t.sale_end_date)        AS sale_ends_at
        FROM events e
        LEFT JOIN ticket_tiers t ON t.event_id = e.id
          LEFT JOIN organiser_profiles op ON op.id = e.organiser_id
        WHERE e.id = ${Number(id)}
          AND e.status IN ('published', 'cancelled', 'ended')
        GROUP BY e.id, op.id
        LIMIT 1
      `
    : await sql`
        SELECT
          e.id, e.title, e.slug, e.description,
          e.venue_name, e.venue_address, e.venue_map_url, e.city,
          e.genre_tags, e.status, e.start_date, e.end_date,
          e.cancelled_at, e.cover_image_url,
            op.organiser_name, op.logo_url AS organiser_logo_url,
          MIN(t.price)                AS min_price_cents,
          COALESCE(SUM(t.quantity), 0) AS total_quantity,
          COALESCE(SUM(t.sold), 0)     AS total_sold,
          MIN(t.sale_start_date)      AS sale_starts_at,
          MAX(t.sale_end_date)        AS sale_ends_at
        FROM events e
        LEFT JOIN ticket_tiers t ON t.event_id = e.id
          LEFT JOIN organiser_profiles op ON op.id = e.organiser_id
        WHERE e.slug = ${id}
          AND e.status IN ('published', 'cancelled', 'ended')
        GROUP BY e.id, op.id
        LIMIT 1
      `;

  if (rows.length === 0) {
    return NextResponse.json({ error: 'Event not found' }, { status: 404 });
  }

  let e: any = rows[0];

  // Return tickets from expired checkout holds before reporting availability,
  // so an event whose last tickets sat in abandoned checkouts isn't "Agotado".
  // Only `sold` changes; the tier query below already reads it fresh.
  if ((await releaseStaleHoldsSafely(Number(e.id))) > 0) {
    const [fresh] = await sql`
      SELECT COALESCE(SUM(sold), 0) AS total_sold
      FROM ticket_tiers
      WHERE event_id = ${e.id}
    `;
    e = { ...e, total_sold: fresh.total_sold };
  }

  // Parse genre tags
  let tags: string[] = [];
  try {
    const raw = String(e.genre_tags || '{}');
    if (raw && raw !== '{}') {
      tags = raw.replace(/[{}"]/g, '').split(',').filter(Boolean);
    }
  } catch { /* swallow */ }

  // Coerce numeric aggregates
  const totalQuantity = Number(e.total_quantity ?? 0);
  const totalSold = Number(e.total_sold ?? 0);
  const minPriceCents =
    e.min_price_cents === null || e.min_price_cents === undefined
      ? null
      : Number(e.min_price_cents);

  // Fetch individual ticket tiers for the detail view
  const tiers = await sql`
    SELECT
      id, name, description, price, quantity, sold,
      max_per_order, sale_start_date, sale_end_date
    FROM ticket_tiers
    WHERE event_id = ${e.id}
    ORDER BY price ASC
  `;

  return NextResponse.json({
    ...e,
    genre_tags: tags,
    cover_image_url: e.cover_image_url || null,
    total_quantity: totalQuantity,
    total_sold: totalSold,
    min_price_cents: minPriceCents,
    ticket_tiers: tiers.map((t: any) => ({
      ...t,
      price: Number(t.price),
      quantity: Number(t.quantity),
      sold: Number(t.sold),
      max_per_order: Number(t.max_per_order),
    })),
  });
  } catch (err: any) {
    console.error('[GET /api/events/:id] ERROR:', err);
    return NextResponse.json(
      { error: err.message, stack: err.stack?.split('\n').slice(0, 5) },
      { status: 500 },
    );
  }
}
