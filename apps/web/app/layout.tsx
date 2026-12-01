import type { Metadata } from "next";
import "../styles/global.css";
import { VercelAnalytics } from "../components/vercel-analytics";
import { siteUrl } from "../lib/site-url";
import { TRPCProvider } from "../lib/trpc-provider";
import { ThemeProvider, ThemeNoFlashScript } from "../lib/theme";
import { AuthSessionProvider } from "../lib/session-provider";

const DESCRIPTION =
  "Boletos para música en vivo en la Ciudad de México, sin cargos ocultos. Para el público y para organizadores independientes.";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: "Boletify · Boletos para música en vivo en CDMX",
  description: DESCRIPTION,
  openGraph: {
    title: "Boletify · Boletos para música en vivo en CDMX",
    description: DESCRIPTION,
    siteName: "Boletify",
    type: "website",
    locale: "es_MX",
  },
  twitter: { card: "summary" },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es-MX" suppressHydrationWarning>
      <head>
        {/* Apply theme synchronously, before paint, to avoid flash. */}
        <ThemeNoFlashScript />
      </head>
      <body>
        <ThemeProvider>
          <AuthSessionProvider>
            <TRPCProvider>{children}</TRPCProvider>
          </AuthSessionProvider>
        </ThemeProvider>
        <VercelAnalytics />
      </body>
    </html>
  );
}
