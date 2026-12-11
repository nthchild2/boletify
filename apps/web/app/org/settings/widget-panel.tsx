"use client";

import { useEffect, useState } from "react";

/** ORG-006: links to the public venue page and the iframe code for the venue's own site. */
export function WidgetPanel({ slug }: { slug: string }) {
  const [origin, setOrigin] = useState("");
  const [copied, setCopied] = useState(false);
  useEffect(() => setOrigin(window.location.origin), []);

  const pageUrl = `${origin}/o/${slug}`;
  const snippet = `<iframe src="${origin}/embed/o/${slug}" title="Boletos" width="100%" height="600" style="border:0"></iframe>`;

  async function copy() {
    await navigator.clipboard.writeText(snippet);
    setCopied(true);
  }

  return (
    <section className="mt-10 rounded-lg border border-border bg-surface p-6">
      <div className="font-body text-[11px] uppercase tracking-[0.06em] text-fg-muted">
        Tu página y tu sitio
      </div>
      <h2 className="mt-2 font-display text-[24px] font-[850] leading-none tracking-[-0.02em] text-fg">
        Vende desde tu propio sitio
      </h2>
      <p className="mt-3 text-[14px] text-fg-muted">
        Tu página pública lista tus próximos eventos con tu logo y tu color.
        Pega el código en tu sitio para mostrar la misma lista ahí.
      </p>
      <p className="mt-4 text-[14px]">
        <a href={`/o/${slug}`} target="_blank" rel="noopener" className="font-mono text-fg underline">
          {pageUrl || `/o/${slug}`}
        </a>
      </p>
      <pre className="mt-4 overflow-x-auto rounded-md border border-border-strong bg-surface-sunken p-3 font-mono text-[12px] text-fg">
        {snippet}
      </pre>
      <button
        type="button"
        onClick={copy}
        className="mt-3 text-[13px] text-fg-muted underline"
      >
        {copied ? "Copiado" : "Copiar código"}
      </button>
    </section>
  );
}
