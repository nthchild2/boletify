"use client";

import { useEffect, useRef } from "react";
import { useSearchParams } from "next/navigation";
import { trpc } from "../../../lib/trpc";
import { formatMoney } from "../org-ui";

const secondaryButton =
  "inline-flex items-center rounded-md border border-border-strong bg-surface px-5 py-3 font-body text-[13px] font-semibold uppercase tracking-[0.04em] text-fg shadow-brick-sm transition hover:bg-surface-sunken disabled:opacity-50";

/** PAY-005: connect a Stripe Express account to receive ticket revenue. */
export function PayoutsPanel() {
  const params = useSearchParams();
  const utils = trpc.useUtils();
  const { data, isLoading, error } = trpc.organiser.payouts.useQuery();

  const refresh = trpc.organiser.refreshPayouts.useMutation({
    onSuccess: (settings) => utils.organiser.payouts.setData(undefined, settings),
  });
  const start = trpc.organiser.startPayoutOnboarding.useMutation({
    onSuccess: ({ url }) => window.location.assign(url),
  });
  const dashboard = trpc.organiser.payoutDashboard.useMutation({
    onSuccess: ({ url }) => window.open(url, "_blank", "noopener"),
  });

  // Back from Stripe: re-read the account once so the status is current
  // even before the webhook arrives.
  const refreshed = useRef(false);
  const backFromStripe = params.get("cobros") === "listo";
  useEffect(() => {
    if (backFromStripe && !refreshed.current) {
      refreshed.current = true;
      refresh.mutate();
    }
  }, [backFromStripe, refresh]);

  const busy = start.isPending || refresh.isPending || dashboard.isPending;
  const actionError = start.error ?? refresh.error ?? dashboard.error;

  return (
    <section
      id="cobros"
      className="mt-10 rounded-lg border border-border bg-surface p-6"
    >
      <div className="font-body text-[11px] uppercase tracking-[0.06em] text-fg-muted">
        Cobros
      </div>
      <h2 className="mt-2 font-display text-[24px] font-[850] leading-none tracking-[-0.02em] text-fg">
        Recibe el dinero de tus boletos
      </h2>
      <p className="mt-3 text-[14px] text-fg-muted">
        Te depositamos el precio de cada boleto vendido, menos la comisión de
        Stripe, en tu cuenta bancaria. Stripe te pide tu RFC, tu CLABE y una
        identificación una sola vez.
      </p>

      {error ? (
        <p className="mt-4 text-[14px] text-fg">{error.message}</p>
      ) : isLoading || !data ? (
        <div className="mt-6 h-6 w-6 animate-spin rounded-full border-2 border-border border-t-primary" />
      ) : (
        <div className="mt-6 space-y-5">
          <div className="flex flex-wrap gap-6">
            <Stat label="Estado" value={STATUS_LABEL[data.status]} />
            <Stat label="Por depositar" value={formatMoney(data.pendingAmount)} />
            <Stat label="Depositado" value={formatMoney(data.sentAmount)} />
          </div>

          {data.status !== "enabled" && data.pendingOrders > 0 ? (
            <p className="text-[14px] text-fg">
              Tienes {data.pendingOrders}{" "}
              {data.pendingOrders === 1 ? "venta" : "ventas"} esperando a que
              termines de configurar tus cobros.
            </p>
          ) : null}

          {actionError ? (
            <p
              role="alert"
              className="rounded-md border border-danger/40 bg-danger/10 px-4 py-3 text-[14px] text-fg"
            >
              {actionError.message}
            </p>
          ) : null}

          <div className="flex flex-wrap items-center gap-3">
            {data.status === "enabled" ? (
              <button
                type="button"
                className={secondaryButton}
                disabled={busy}
                onClick={() => dashboard.mutate()}
              >
                Ver mis depósitos en Stripe
              </button>
            ) : (
              <button
                type="button"
                className={secondaryButton}
                disabled={busy}
                onClick={() => start.mutate()}
              >
                {start.isPending
                  ? "Abriendo Stripe…"
                  : data.status === "not_started"
                    ? "Configurar cobros con Stripe"
                    : "Terminar configuración en Stripe"}
              </button>
            )}
            {data.status === "incomplete" ? (
              <button
                type="button"
                className="text-[13px] text-fg-muted underline"
                disabled={busy}
                onClick={() => refresh.mutate()}
              >
                {refresh.isPending ? "Revisando…" : "Ya terminé, revisar de nuevo"}
              </button>
            ) : null}
          </div>
        </div>
      )}
    </section>
  );
}

const STATUS_LABEL = {
  not_started: "Sin configurar",
  incomplete: "Pendiente en Stripe",
  enabled: "Activo",
} as const;

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="font-body text-[11px] uppercase tracking-[0.06em] text-fg-muted">
        {label}
      </div>
      <div className="mt-1 font-mono text-[18px] text-fg">{value}</div>
    </div>
  );
}
