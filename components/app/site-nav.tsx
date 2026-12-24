"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "cn";

const NAV_ITEMS = [{ href: "/partidos", label: "Partidos" }];

function isActive(pathname: string | null, href: string) {
  if (!pathname) return false;
  if (href === "/partidos") {
    return (
      pathname === "/partidos" ||
      (pathname.startsWith("/partidos/") &&
        !pathname.startsWith("/partidos/nuevo"))
    );
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function SiteNav() {
  const pathname = usePathname();

  return (
    <>
      {NAV_ITEMS.map((item) => {
        const active = isActive(pathname, item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "rounded-full px-2.5 py-1.5 text-sm font-medium transition-colors sm:px-3",
              active
                ? "bg-accent text-foreground shadow-sm ring-1 ring-border/70"
                : "text-muted-foreground hover:bg-accent/60 hover:text-foreground",
            )}
          >
            {item.label}
          </Link>
        );
      })}
    </>
  );
}
