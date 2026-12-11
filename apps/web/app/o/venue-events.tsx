import type { CSSProperties } from "react";
import { formatEventDate, formatEventTime, formatMxnPrice } from "@boletify/routes";
import { readableTextOn, type VenueEvent } from "@boletify/api/venue-page";
import { withPromoter } from "../../lib/promoter-link";

/** CSS variables for the venue's brand color (falls back to the theme's primary). */
export function brandStyle(brandColor: string | null): CSSProperties {
  if (!brandColor) return {};
  return {
    ["--venue-accent" as string]: brandColor,
    ["--venue-accent-fg" as string]: readableTextOn(brandColor),
  };
}

/** Upcoming events of one venue, shared by /o/{slug} and the widget. */
export function VenueEventList({
  events,
  baseUrl = "",
  newTab = false,
  promoter = null,
}: {
  events: VenueEvent[];
  baseUrl?: string;
  newTab?: boolean;
  /** RRPP code to keep on the event links (?rp=). */
  promoter?: string | null;
}) {
  if (events.length === 0) {
    return (
      <p className="rounded-lg border border-border bg-surface p-6 text-[15px] text-fg-muted">
        No hay eventos próximos por ahora.
      </p>
    );
  }
  return (
    <ul className="grid gap-3">
      {events.map((event) => {
        const date = event.startDate.toISOString();
        return (
          <li
            key={event.id}
            className="flex items-center gap-4 rounded-lg border border-border bg-surface p-4"
          >
            <div className="w-16 shrink-0 text-center font-mono text-[12px] uppercase leading-tight text-fg-muted">
              {formatEventDate(date, { day: "numeric", month: "short" })}
              <div className="text-fg">{formatEventTime(date)}</div>
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate font-display text-[18px] font-[850] leading-tight text-fg">
                {event.title}
              </div>
              <div className="truncate text-[13px] text-fg-muted">
                {event.venueName} · {event.city}
                {event.fromPrice != null ? ` · desde ${formatMxnPrice(event.fromPrice)}` : ""}
              </div>
            </div>
            <a
              href={withPromoter(`${baseUrl}/events/${event.id}`, promoter)}
              target={newTab ? "_blank" : undefined}
              rel={newTab ? "noopener" : undefined}
              className="shrink-0 rounded-md border border-border-ink bg-[var(--venue-accent,var(--color-primary))] px-4 py-2 font-body text-[12px] font-semibold uppercase tracking-[0.04em] text-[var(--venue-accent-fg,var(--color-primary-fg))]"
            >
              Boletos
            </a>
          </li>
        );
      })}
    </ul>
  );
}
