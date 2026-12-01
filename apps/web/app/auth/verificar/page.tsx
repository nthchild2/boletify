import { Routes } from "@boletify/routes";
import { BrutalButton, Container, PageShell, SiteNav } from "../../../components/brutal-glass";

export const dynamic = "force-dynamic";
export const metadata = { title: "Confirma tu correo - Boletify" };

const heading = "mt-3 font-display text-[36px] font-black leading-none tracking-[-0.03em] text-fg";
const copy = "mt-4 text-body-lg text-fg-secondary";

/**
 * Landing page for the emailed verification link. Confirming takes a click
 * (a POST), so link scanners that open emails automatically can't confirm an
 * address for someone who never asked.
 */
export default async function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { token, listo, error } = await searchParams;

  let content: React.ReactNode;
  if (listo) {
    content = (
      <>
        <h1 className={heading}>Correo confirmado.</h1>
        <p className={copy}>
          Ya puedes ver en tu cuenta los boletos comprados con este correo, en la web o en la app.
        </p>
        <BrutalButton href={Routes.MY_TICKETS} size="xl" className="mt-6">
          Ver mis boletos →
        </BrutalButton>
      </>
    );
  } else if (error) {
    content = (
      <>
        <h1 className={heading}>Enlace no válido</h1>
        <p className={copy}>
          Ese enlace ya se usó o caducó. Inicia sesión y pide uno nuevo desde Mis boletos.
        </p>
        <BrutalButton href={Routes.MY_TICKETS} variant="secondary" className="mt-6">
          Ir a mis boletos
        </BrutalButton>
      </>
    );
  } else if (typeof token === "string" && token) {
    content = (
      <>
        <h1 className={heading}>Confirma tu correo.</h1>
        <p className={copy}>
          Confirma que este correo es tuyo para ver en tu cuenta los boletos comprados con él. Si no creaste una
          cuenta en Boletify, cierra esta página.
        </p>
        <form action="/api/auth/verify-email" method="post" className="mt-6">
          <input type="hidden" name="token" value={token} />
          <BrutalButton type="submit" size="xl">
            Confirmar mi correo →
          </BrutalButton>
        </form>
      </>
    );
  } else {
    content = (
      <>
        <h1 className={heading}>Enlace incompleto</h1>
        <p className={copy}>Abre el enlace completo desde tu correo o pide uno nuevo desde Mis boletos.</p>
        <BrutalButton href={Routes.MY_TICKETS} variant="secondary" className="mt-6">
          Ir a mis boletos
        </BrutalButton>
      </>
    );
  }

  return (
    <PageShell mesh="ambient">
      <SiteNav />
      <section className="border-t border-border py-16 md:py-24">
        <Container className="max-w-[640px]">
          <div className="rounded-lg border border-border bg-surface/80 p-6 shadow-brick-sm">
            <div className="font-body text-overline uppercase text-fg-muted">Tu cuenta</div>
            {content}
          </div>
        </Container>
      </section>
    </PageShell>
  );
}
