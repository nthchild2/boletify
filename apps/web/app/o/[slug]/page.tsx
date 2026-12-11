import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getVenuePage } from "@boletify/api/venue-page";
import { Container, Footer, PageShell, SiteNav } from "../../../components/brutal-glass";
import { VenueEventList, brandStyle } from "../venue-events";
import { promoterParam } from "../../../lib/promoter-link";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ rp?: string | string[] }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const page = await getVenuePage(slug);
  if (!page) return {};
  return {
    title: `${page.organiserName} · Boletos en Boletify`,
    description: page.bio ?? `Próximos eventos de ${page.organiserName}.`,
  };
}

/** ORG-006: the venue's own page, with its logo, cover and brand color. */
export default async function VenuePage({ params, searchParams }: Props) {
  const { slug } = await params;
  const page = await getVenuePage(slug);
  if (!page) notFound();

  return (
    <PageShell>
      <SiteNav />
      <div style={brandStyle(page.brandColor)}>
        {page.coverImageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={page.coverImageUrl} alt="" className="h-56 w-full object-cover md:h-80" />
        ) : (
          <div className="h-24 w-full bg-[var(--venue-accent,var(--color-primary))] md:h-32" />
        )}
        <Container>
          <section className="py-10">
            <div className="flex items-center gap-5">
              {page.logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={page.logoUrl}
                  alt=""
                  className="h-20 w-20 shrink-0 rounded-full border border-border-strong object-cover"
                />
              ) : null}
              <h1 className="font-display text-[40px] font-[850] leading-[0.95] tracking-[-0.03em] text-fg md:text-[56px]">
                {page.organiserName}
              </h1>
            </div>
            {page.bio ? (
              <p className="mt-5 max-w-2xl text-body-lg leading-8 text-fg-secondary">{page.bio}</p>
            ) : null}

            <h2 className="mt-12 font-body text-[11px] uppercase tracking-[0.06em] text-fg-muted">
              Próximos eventos
            </h2>
            <div className="mt-4">
              <VenueEventList events={page.events} promoter={promoterParam((await searchParams).rp)} />
            </div>
          </section>
        </Container>
      </div>
      <Footer />
    </PageShell>
  );
}
