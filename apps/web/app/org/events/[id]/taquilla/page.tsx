"use client";

import { use, useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { formatMxnPrice } from "@boletify/routes";
import { cn } from "../../../../../lib/utils";

type Method = "cash" | "terminal";
type DoorTier = { id: number; name: string; price: number; available: number };
type CashUpTotals = { sales: number; tickets: number; cash: number; terminal: number; total: number };
type CashUp = {
  sellers: Array<CashUpTotals & { sellerId: number | null; seller: string; tiers: Array<{ name: string; tickets: number }> }>;
  totals: CashUpTotals;
};
type Sale = { orderNumber: string; total: number; tickets: string[]; admitted: boolean };
type BoxOfficeData = { event: { id: number; title: string; venueName: string }; tiers: DoorTier[]; cashUp: CashUp };

const METHOD_LABEL: Record<Method, string> = { cash: "Efectivo", terminal: "Terminal" };

const input =
  "h-11 w-full rounded-md border border-border-strong bg-surface-sunken px-3 font-body text-[15px] text-fg placeholder:text-fg-subtle focus:border-primary focus:outline-none";
const label = "font-body text-[11px] uppercase tracking-[0.06em] text-fg-muted";

function money(cents: number): string {
  return cents === 0 ? "$0" : formatMxnPrice(cents);
}

/** POS-001: door box office. Sell at the venue, then cash up at the end of the night. */
export default function BoxOfficePage({ params }: { params: Promise<{ id: string }> }) {
  const eventId = Number(use(params).id);
  const url = `/api/org/events/${eventId}/box-office`;

  const [data, setData] = useState<BoxOfficeData | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [cart, setCart] = useState<Record<number, number>>({});
  const [method, setMethod] = useState<Method>("cash");
  const [buyerName, setBuyerName] = useState("");
  const [admit, setAdmit] = useState(true);
  const [busy, setBusy] = useState(false);
  const [saleError, setSaleError] = useState<string | null>(null);
  const [lastSale, setLastSale] = useState<Sale | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch(url, { credentials: "same-origin" });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || `Error ${res.status}`);
      setData(body as BoxOfficeData);
      setLoadError(null);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "No pudimos cargar la taquilla.");
    }
  }, [url]);

  useEffect(() => {
    load();
    const timer = setInterval(load, 20_000);
    return () => clearInterval(timer);
  }, [load]);

  const tiers = data?.tiers ?? [];
  const count = Object.values(cart).reduce((a, b) => a + b, 0);
  const total = tiers.reduce((sum, t) => sum + t.price * (cart[t.id] ?? 0), 0);

  function step(tier: DoorTier, delta: number) {
    setLastSale(null);
    setCart((c) => {
      const next = Math.min(Math.max((c[tier.id] ?? 0) + delta, 0), tier.available);
      return { ...c, [tier.id]: next };
    });
  }

  async function sell(e: FormEvent) {
    e.preventDefault();
    if (count === 0 || busy) return;
    setBusy(true);
    setSaleError(null);
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          items: Object.entries(cart).map(([tierId, quantity]) => ({ tierId: Number(tierId), quantity })),
          method,
          buyerName: buyerName.trim() || undefined,
          admit,
        }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || `Error ${res.status}`);
      setLastSale(body.sale);
      setData((d) => (d ? { ...d, tiers: body.tiers, cashUp: body.cashUp } : d));
      setCart({});
      setBuyerName("");
    } catch (err) {
      setSaleError(err instanceof Error ? err.message : "No se registró la venta. Intenta de nuevo.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-5xl px-4 py-8">
      <Link href={`/org/events/${eventId}#check-in`} className="text-[14px] text-fg-muted hover:text-fg">
        ← Volver al evento
      </Link>
      <h1 className="mt-3 font-display text-[32px] font-bold text-fg">Taquilla</h1>
      {data ? (
        <p className="text-[14px] text-fg-muted">
          {data.event.title} · {data.event.venueName}
        </p>
      ) : null}
      {loadError ? (
        <p role="alert" className="mt-4 rounded-md border border-danger/40 bg-danger/10 px-4 py-3 text-[14px] text-fg">
          {loadError}
        </p>
      ) : null}

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <form onSubmit={sell} className="rounded-lg border border-border bg-surface p-6">
          <div className={label}>Nueva venta</div>
          <p className="mt-1 text-[13px] text-fg-muted">
            Precio de taquilla sin cargo por servicio. El dinero se queda contigo; no pasa por Boletify.
          </p>

          <ul className="mt-4 divide-y divide-border">
            {tiers.map((tier) => {
              const n = cart[tier.id] ?? 0;
              return (
                <li key={tier.id} className="flex items-center gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    <div className="font-body text-[16px] font-semibold text-fg">{tier.name}</div>
                    <div className="text-[13px] text-fg-muted">
                      {money(tier.price)} · {tier.available > 0 ? `quedan ${tier.available}` : "agotado"}
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label={`Quitar un ${tier.name}`}
                    onClick={() => step(tier, -1)}
                    disabled={n === 0}
                    className="h-11 w-11 rounded-md border border-border-strong text-[20px] text-fg disabled:opacity-40"
                  >
                    −
                  </button>
                  <span className="w-8 text-center font-mono text-[18px] text-fg">{n}</span>
                  <button
                    type="button"
                    aria-label={`Agregar un ${tier.name}`}
                    onClick={() => step(tier, 1)}
                    disabled={n >= tier.available}
                    className="h-11 w-11 rounded-md border border-border-strong text-[20px] text-fg disabled:opacity-40"
                  >
                    +
                  </button>
                </li>
              );
            })}
            {data && tiers.length === 0 ? <li className="py-3 text-[14px] text-fg-muted">Este evento no tiene boletos.</li> : null}
          </ul>

          <fieldset className="mt-5">
            <legend className={label}>Forma de pago</legend>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {(Object.keys(METHOD_LABEL) as Method[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  aria-pressed={method === m}
                  onClick={() => setMethod(m)}
                  className={cn(
                    "h-11 rounded-md border font-body text-[15px]",
                    method === m ? "border-fg bg-surface-sunken font-semibold text-fg" : "border-border-strong text-fg-muted",
                  )}
                >
                  {METHOD_LABEL[m]}
                </button>
              ))}
            </div>
          </fieldset>

          <label className="mt-5 block">
            <span className={label}>Nombre (opcional)</span>
            <input
              className={cn(input, "mt-2")}
              value={buyerName}
              onChange={(e) => setBuyerName(e.target.value)}
              placeholder="Para encontrarlo en el check-in"
              maxLength={120}
            />
          </label>

          <label className="mt-4 flex items-center gap-2 text-[14px] text-fg">
            <input type="checkbox" checked={admit} onChange={(e) => setAdmit(e.target.checked)} />
            Darles entrada ahora
          </label>

          {saleError ? (
            <p role="alert" className="mt-4 rounded-md border border-danger/40 bg-danger/10 px-4 py-3 text-[14px] text-fg">
              {saleError}
            </p>
          ) : null}
          {lastSale ? (
            <p role="status" className="mt-4 rounded-md border border-success/40 bg-success/10 px-4 py-3 text-[14px] text-fg">
              <strong>Venta registrada · {money(lastSale.total)}</strong>
              <br />
              {lastSale.tickets.length} boleto(s), orden {lastSale.orderNumber}.{" "}
              {lastSale.admitted ? "Ya tienen entrada." : "Pueden entrar con el número de boleto en el check-in."}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={count === 0 || busy}
            className="mt-5 inline-flex w-full items-center justify-center rounded-md border border-border-ink bg-primary px-5 py-4 font-display text-[18px] font-bold text-primary-fg shadow-brick-md transition hover:bg-primary-hover disabled:opacity-50"
          >
            {busy ? "Registrando…" : count === 0 ? "Elige boletos" : `Cobrar ${money(total)} · ${count} boleto(s)`}
          </button>
        </form>

        <section className="rounded-lg border border-border bg-surface p-6">
          <div className={label}>Corte de caja</div>
          {data ? (
            <>
              <div className="mt-2 font-mono text-[36px] leading-none text-fg">{money(data.cashUp.totals.total)}</div>
              <p className="mt-2 text-[13px] text-fg-muted">
                {data.cashUp.totals.tickets} boleto(s) en {data.cashUp.totals.sales} venta(s) · efectivo{" "}
                {money(data.cashUp.totals.cash)} · terminal {money(data.cashUp.totals.terminal)}
              </p>
              <ul className="mt-4 divide-y divide-border">
                {data.cashUp.sellers.map((s) => (
                  <li key={s.sellerId ?? s.seller} className="py-3">
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="font-body text-[15px] font-semibold text-fg">{s.seller}</span>
                      <span className="font-mono text-[15px] text-fg">{money(s.total)}</span>
                    </div>
                    <div className="text-[13px] text-fg-muted">
                      Efectivo {money(s.cash)} · Terminal {money(s.terminal)} ·{" "}
                      {s.tiers.map((t) => `${t.tickets} ${t.name}`).join(", ")}
                    </div>
                  </li>
                ))}
                {data.cashUp.sellers.length === 0 ? (
                  <li className="py-3 text-[14px] text-fg-muted">Todavía no hay ventas en taquilla.</li>
                ) : null}
              </ul>
              <p className="mt-4 text-[12px] text-fg-muted">
                Cuenta el efectivo de cada persona contra su línea antes de cerrar la noche.
              </p>
            </>
          ) : (
            <p className="mt-2 text-[14px] text-fg-muted">Cargando…</p>
          )}
        </section>
      </div>
    </main>
  );
}
