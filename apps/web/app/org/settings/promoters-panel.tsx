"use client";

import { useEffect, useState, type FormEvent } from "react";
import { formatMxnPrice } from "@boletify/routes";
import { trpc } from "../../../lib/trpc";

const input =
  "h-11 rounded-md border border-border-strong bg-surface-sunken px-3 font-body text-[15px] text-fg placeholder:text-fg-subtle focus:border-primary focus:outline-none";

function money(cents: number): string {
  return cents === 0 ? "$0" : formatMxnPrice(cents);
}

/** RRPP-001: promoters with their own link and the commission they've earned. */
export function PromotersPanel({ slug }: { slug: string }) {
  const utils = trpc.useUtils();
  const { data, error } = trpc.organiser.promoters.useQuery(undefined, { retry: false });
  const add = trpc.organiser.addPromoter.useMutation({
    onSuccess: () => {
      setName("");
      setCode("");
      return utils.organiser.promoters.invalidate();
    },
  });
  const update = trpc.organiser.updatePromoter.useMutation({
    onSuccess: () => utils.organiser.promoters.invalidate(),
  });

  const [origin, setOrigin] = useState("");
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [percent, setPercent] = useState("10");
  useEffect(() => setOrigin(window.location.origin), []);

  // Door staff can't see promoters; hide the section rather than show an error.
  if (error?.data?.code === "NOT_FOUND") return null;

  function submit(e: FormEvent) {
    e.preventDefault();
    add.mutate({ name, code, commissionPercent: Number(percent) || 0 });
  }

  const actionError = add.error ?? update.error;

  return (
    <section className="mt-10 rounded-lg border border-border bg-surface p-6">
      <div className="font-body text-[11px] uppercase tracking-[0.06em] text-fg-muted">RRPP</div>
      <h2 className="mt-2 font-display text-[24px] font-[850] leading-none tracking-[-0.02em] text-fg">
        Links de promotores
      </h2>
      <p className="mt-3 text-[14px] text-fg-muted">
        Cada RRPP comparte su link. Lo que se compra desde ahí se le acredita, y aquí ves su comisión.
        La comisión la pagas tú directamente; Boletify no la cobra ni la envía.
      </p>

      {data && data.promoters.length > 0 ? (
        <>
          <ul className="mt-5 divide-y divide-border rounded-md border border-border">
            {data.promoters.map((p) => (
              <li key={p.id} className="px-4 py-3">
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <span className="text-[15px] font-semibold text-fg">{p.name}</span>
                  <span className="font-mono text-[12px] text-fg-muted">{p.code}</span>
                  <span className="ml-auto font-mono text-[14px] text-fg">{money(p.commission)}</span>
                </div>
                <div className="mt-1 text-[13px] text-fg-muted">
                  {p.tickets} boleto(s) · ventas {money(p.revenue)} · {p.commissionPercent}%
                  {p.active ? "" : " · link apagado"}
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-3">
                  <span className="truncate font-mono text-[12px] text-fg">
                    {origin}/o/{slug}?rp={p.code}
                  </span>
                  <button
                    type="button"
                    className="text-[13px] text-fg-muted underline"
                    onClick={() => navigator.clipboard.writeText(`${origin}/o/${slug}?rp=${p.code}`)}
                  >
                    Copiar link
                  </button>
                  <button
                    type="button"
                    className="text-[13px] text-fg-muted underline"
                    onClick={() => update.mutate({ id: p.id, active: !p.active })}
                  >
                    {p.active ? "Apagar link" : "Encender link"}
                  </button>
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-[13px] text-fg-muted">
            Total: {data.totals.tickets} boleto(s), ventas {money(data.totals.revenue)}, comisiones{" "}
            {money(data.totals.commission)}. También funciona en el link de un evento: agrega ?rp=CÓDIGO.
          </p>
        </>
      ) : data ? (
        <p className="mt-5 text-[14px] text-fg-muted">Todavía no tienes RRPP.</p>
      ) : null}

      <form onSubmit={submit} className="mt-5 flex flex-wrap items-center gap-3">
        <input
          required
          className={`${input} min-w-[160px] flex-1`}
          placeholder="Nombre"
          value={name}
          onChange={(e) => setName(e.target.value)}
          aria-label="Nombre del RRPP"
          maxLength={80}
        />
        <input
          required
          className={`${input} w-[140px] font-mono uppercase`}
          placeholder="CÓDIGO"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          aria-label="Código del link"
          maxLength={20}
        />
        <label className="flex items-center gap-2 text-[14px] text-fg">
          <input
            type="number"
            min={0}
            max={50}
            className={`${input} w-[80px]`}
            value={percent}
            onChange={(e) => setPercent(e.target.value)}
            aria-label="Comisión en porcentaje"
          />
          %
        </label>
        <button
          type="submit"
          disabled={add.isPending}
          className="inline-flex items-center rounded-md border border-border-strong bg-surface px-5 py-3 font-body text-[13px] font-semibold uppercase tracking-[0.04em] text-fg shadow-brick-sm transition hover:bg-surface-sunken disabled:opacity-50"
        >
          {add.isPending ? "Agregando…" : "Agregar"}
        </button>
      </form>

      {actionError || error ? (
        <p role="alert" className="mt-4 rounded-md border border-danger/40 bg-danger/10 px-4 py-3 text-[14px] text-fg">
          {(actionError ?? error)?.message}
        </p>
      ) : null}
    </section>
  );
}
