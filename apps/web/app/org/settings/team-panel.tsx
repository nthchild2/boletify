"use client";

import { useState, type FormEvent } from "react";
import { trpc } from "../../../lib/trpc";

const ROLE_LABEL = {
  owner: "Dueño",
  admin: "Administrador",
  door: "Puerta y taquilla",
} as const;

const input =
  "h-11 rounded-md border border-border-strong bg-surface-sunken px-3 font-body text-[15px] text-fg placeholder:text-fg-subtle focus:border-primary focus:outline-none";

/** ORG-005: the organiser's team. Only the owner can change it. */
export function TeamPanel() {
  const utils = trpc.useUtils();
  const { data, error } = trpc.organiser.team.useQuery();
  const done = { onSuccess: () => utils.organiser.team.invalidate() };
  const add = trpc.organiser.addTeamMember.useMutation({
    onSuccess: () => {
      setEmail("");
      return utils.organiser.team.invalidate();
    },
  });
  const change = trpc.organiser.updateTeamMember.useMutation(done);
  const remove = trpc.organiser.removeTeamMember.useMutation(done);

  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"admin" | "door">("door");

  if (error || !data) return null;
  const isOwner = data.myRole === "owner";
  const actionError = add.error ?? change.error ?? remove.error;

  function submit(e: FormEvent) {
    e.preventDefault();
    add.mutate({ email, role });
  }

  return (
    <section className="mt-10 rounded-lg border border-border bg-surface p-6">
      <div className="font-body text-[11px] uppercase tracking-[0.06em] text-fg-muted">
        Equipo
      </div>
      <h2 className="mt-2 font-display text-[24px] font-[850] leading-none tracking-[-0.02em] text-fg">
        Quién trabaja contigo
      </h2>
      <p className="mt-3 text-[14px] text-fg-muted">
        Administrador: eventos, ventas y códigos, sin cobros ni equipo.
        Puerta y taquilla: solo check-in y venta en puerta.
      </p>

      <ul className="mt-5 divide-y divide-border rounded-md border border-border">
        {data.members.map((m) => (
          <li key={m.id ?? "owner"} className="flex items-center gap-3 px-4 py-3">
            <div className="min-w-0 flex-1">
              <div className="truncate text-[14px] text-fg">{m.name || m.email}</div>
              {m.name ? <div className="truncate text-[12px] text-fg-muted">{m.email}</div> : null}
            </div>
            {isOwner && m.id !== null ? (
              <>
                <select
                  aria-label={`Rol de ${m.email}`}
                  className={`${input} h-9 text-[13px]`}
                  value={m.role}
                  onChange={(e) =>
                    change.mutate({ memberId: m.id!, role: e.target.value })
                  }
                >
                  <option value="admin">{ROLE_LABEL.admin}</option>
                  <option value="door">{ROLE_LABEL.door}</option>
                </select>
                <button
                  type="button"
                  className="text-[13px] text-fg-muted underline"
                  onClick={() => remove.mutate({ memberId: m.id! })}
                >
                  Quitar
                </button>
              </>
            ) : (
              <span className="font-mono text-[12px] text-fg-muted">{ROLE_LABEL[m.role]}</span>
            )}
          </li>
        ))}
      </ul>

      {isOwner ? (
        <form onSubmit={submit} className="mt-5 flex flex-wrap items-center gap-3">
          <input
            type="email"
            required
            className={`${input} min-w-[220px] flex-1`}
            placeholder="correo@ejemplo.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-label="Correo de la persona"
          />
          <select
            aria-label="Rol"
            className={input}
            value={role}
            onChange={(e) => setRole(e.target.value as "admin" | "door")}
          >
            <option value="door">{ROLE_LABEL.door}</option>
            <option value="admin">{ROLE_LABEL.admin}</option>
          </select>
          <button
            type="submit"
            disabled={add.isPending}
            className="inline-flex items-center rounded-md border border-border-strong bg-surface px-5 py-3 font-body text-[13px] font-semibold uppercase tracking-[0.04em] text-fg shadow-brick-sm transition hover:bg-surface-sunken disabled:opacity-50"
          >
            {add.isPending ? "Agregando…" : "Agregar"}
          </button>
        </form>
      ) : null}

      {actionError ? (
        <p role="alert" className="mt-4 rounded-md border border-danger/40 bg-danger/10 px-4 py-3 text-[14px] text-fg">
          {actionError.message}
        </p>
      ) : null}
    </section>
  );
}
