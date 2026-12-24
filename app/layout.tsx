import type { Metadata, Viewport } from "next";
import { Bebas_Neue, JetBrains_Mono, Manrope } from "next/font/google";
import "./globals.css";
import { SiteHeader } from "@/components/app/site-header";

const bodyFont = Manrope({
  variable: "--font-body",
  subsets: ["latin"],
  display: "swap",
});

const monoFont = JetBrains_Mono({
  variable: "--font-mono-code",
  subsets: ["latin"],
  display: "swap",
});

// Condensed display face for scoreboard-style headings and numerals.
const displayFont = Bebas_Neue({
  variable: "--font-display-face",
  weight: "400",
  subsets: ["latin"],
  display: "swap",
});

/** Default to the night-pitch theme unless the visitor chose light. */
const themeScript = `(function(){try{if(localStorage.getItem("humbol-theme")==="light"){document.documentElement.classList.remove("dark");}}catch(e){}})();`;

export const metadata: Metadata = {
  title: "Humbol Stats",
  description:
    "Analítica de video de fútbol amateur: estadísticas físicas por jugador",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#0b1410" },
    { media: "(prefers-color-scheme: light)", color: "#f7faf6" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="es"
      suppressHydrationWarning
      className={`dark ${bodyFont.variable} ${monoFont.variable} ${displayFont.variable} h-full antialiased`}
    >
      <body className="relative flex min-h-full flex-col bg-background text-foreground">
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />

        {/* Ambient stadium glow: fixed, non-interactive, behind everything. */}
        <div
          aria-hidden
          className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
        >
          <div className="absolute -top-52 left-1/2 h-[34rem] w-[min(92vw,46rem)] -translate-x-1/2 rounded-full bg-primary/10 blur-3xl dark:bg-primary/[0.12]" />
          <div className="absolute -right-32 top-1/3 h-96 w-96 rounded-full bg-chart-2/10 blur-3xl" />
          <div className="absolute -left-40 bottom-0 h-80 w-80 rounded-full bg-chart-5/10 blur-3xl" />
          <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-primary/50 to-transparent" />
        </div>

        <SiteHeader />
        <main className="flex flex-1 flex-col">{children}</main>
      </body>
    </html>
  );
}
