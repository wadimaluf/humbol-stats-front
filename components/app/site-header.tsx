import Link from "next/link";
import { Suspense } from "react";
import { Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { SiteNav } from "@/components/app/site-nav";
import { ThemeToggle } from "@/components/app/theme-toggle";

const NAV_LINK_CLASS =
  "rounded-full px-2.5 py-1.5 text-sm font-medium transition-colors sm:px-3";
const NAV_LINK_IDLE =
  "text-muted-foreground hover:bg-accent/60 hover:text-foreground";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-50 border-b border-border/70 bg-background/75 backdrop-blur-xl">
      <div className="mx-auto flex min-h-16 w-full max-w-6xl flex-wrap items-center justify-between gap-x-2 gap-y-2 px-4 py-2">
        <Link
          href="/"
          className="group flex shrink-0 items-center gap-2.5"
          aria-label="Humbol Stats — inicio"
        >
          <span className="relative flex size-9 items-center justify-center rounded-xl bg-primary font-display text-2xl leading-none text-primary-foreground shadow-[0_0_26px_-6px_var(--primary)] transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-105">
            H
            <span className="absolute inset-0 rounded-xl ring-1 ring-inset ring-white/25" />
          </span>
          <span className="flex flex-col leading-none">
            <span className="font-display text-xl tracking-[0.08em] uppercase">
              Humbol
            </span>
            <span className="text-primary text-[0.6rem] font-semibold tracking-[0.42em] uppercase">
              Stats
            </span>
          </span>
        </Link>

        <nav className="ml-auto flex items-center gap-0.5 sm:gap-1">
          <Suspense
            fallback={
              <Link
                href="/partidos"
                className={`${NAV_LINK_CLASS} ${NAV_LINK_IDLE}`}
              >
                Partidos
              </Link>
            }
          >
            <SiteNav />
          </Suspense>

          <ThemeToggle />

          <Button
            nativeButton={false}
            size="sm"
            className="ml-0.5 rounded-full px-2.5 shadow-[0_0_22px_-8px_var(--primary)] sm:px-3.5"
            render={<Link href="/partidos/nuevo" aria-label="Cargar partido" />}
          >
            <Plus data-icon="inline-start" />
            <span className="hidden sm:inline">Cargar partido</span>
          </Button>
        </nav>
      </div>
    </header>
  );
}
