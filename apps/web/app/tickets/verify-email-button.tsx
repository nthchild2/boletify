"use client";

import { useState } from "react";
import { BrutalButton } from "../../components/brutal-glass";

/** Sends the signed-in account a link to confirm its email. */
export function VerifyEmailButton({ email }: { email: string }) {
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);
  const [devVerifyUrl, setDevVerifyUrl] = useState<string | null>(null);

  async function send() {
    setState("sending");
    setError(null);
    try {
      const res = await fetch("/api/auth/verify-email/request", { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "No pudimos enviar el enlace.");
      if (data.alreadyVerified) {
        window.location.reload();
        return;
      }
      setDevVerifyUrl(data.devVerifyUrl ?? null);
      setState("sent");
    } catch (err) {
      setError(err instanceof Error ? err.message : "No pudimos enviar el enlace.");
      setState("idle");
    }
  }

  if (state === "sent") {
    return (
      <div className="mt-5" role="status">
        <p className="text-body-md text-fg">
          Te enviamos un enlace a <span className="font-mono">{email}</span>. Ábrelo para confirmar tu correo y
          revisa también tu carpeta de spam.
        </p>
        {devVerifyUrl ? (
          <p className="mt-4 rounded-md border border-warning p-3 text-body-sm text-fg">
            Modo desarrollo (sin servicio de correo):{" "}
            <a href={devVerifyUrl} className="break-all font-mono text-primary underline">
              abrir el enlace
            </a>
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <div className="mt-5">
      <BrutalButton type="button" onClick={send} disabled={state === "sending"}>
        {state === "sending" ? "Enviando…" : "Enviarme el enlace"}
      </BrutalButton>
      {error ? (
        <p role="alert" className="mt-3 text-body-sm text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
