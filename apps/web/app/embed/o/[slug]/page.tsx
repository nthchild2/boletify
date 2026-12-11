import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getVenuePage } from "@boletify/api/venue-page";
import { siteUrl } from "../../../../lib/site-url";
import { VenueEventList, brandStyle } from "../../../o/venue-events";
import { promoterParam } from "../../../../lib/promoter-link";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { robots: { index: false } };

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ rp?: string | string[] }> };

/**
 * ORG-006: widget for the venue's own website, loaded in an iframe:
 *   <iframe src="https://boletify.mx/embed/o/{slug}" width="100%" height="600"></iframe>
 * Links open Boletify in a new tab, where the buyer pays.
 */
export default async function VenueWidget({ params, searchParams }: Props) {
  const { slug } = await params;
  const page = await getVenuePage(slug);
  if (!page) notFound();
  const base = siteUrl().replace(/\/$/, "");

  return (
    <main className="min-h-screen bg-bg p-4" style={brandStyle(page.brandColor)}>
      <VenueEventList events={page.events} baseUrl={base} newTab promoter={promoterParam((await searchParams).rp)} />
      <p className="mt-4 text-center font-mono text-[11px] text-fg-muted">
        Boletos con{" "}
        <a href={`${base}/o/${page.slug}`} target="_blank" rel="noopener" className="underline">
          Boletify
        </a>
      </p>
    </main>
  );
}
