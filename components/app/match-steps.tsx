import Link from "next/link";
import { Check, ChevronRight } from "lucide-react";

import { cn } from "cn";

const STEPS = [
  { key: "cancha", label: "Cancha", hrefPrefix: "/partidos" },
  { key: "roster", label: "Roster", hrefPrefix: "/roster" },
  { key: "dashboard", label: "Estadísticas", hrefPrefix: "" },
] as const;

/** Shared stepper for the post-processing review flow of a match. */
export function MatchSteps({
  matchId,
  current,
}: {
  matchId: string;
  current: 0 | 1 | 2;
}) {
  return (
    <ol className="flex flex-wrap items-center gap-1.5 text-sm">
      {STEPS.map((step, index) => {
        const href =
          index === 2
            ? `/partidos/${matchId}`
            : `/partidos/${matchId}/${step.key}`;
        const isCurrent = index === current;
        const isDone = index < current;
        return (
          <li key={step.key} className="flex items-center gap-1.5">
            <Link
              href={href}
              aria-current={isCurrent ? "step" : undefined}
              className={cn(
                "inline-flex items-center gap-2 rounded-full border px-2.5 py-1.5 transition-all duration-200",
                isCurrent
                  ? "border-primary/50 bg-primary/12 text-foreground shadow-[0_0_22px_-8px_var(--primary)]"
                  : isDone
                    ? "border-border/70 bg-card/50 text-muted-foreground hover:border-primary/40 hover:text-foreground"
                    : "border-transparent text-muted-foreground/70 hover:border-border/70 hover:bg-card/40 hover:text-foreground",
              )}
            >
              <span
                className={cn(
                  "flex size-5 items-center justify-center rounded-full text-[0.62rem] font-bold tabular-nums",
                  isCurrent
                    ? "bg-primary text-primary-foreground"
                    : isDone
                      ? "bg-primary/15 text-primary"
                      : "bg-muted text-muted-foreground",
                )}
              >
                {isDone ? <Check className="size-3" /> : index + 1}
              </span>
              <span className="font-medium">{step.label}</span>
            </Link>
            {index < STEPS.length - 1 && (
              <ChevronRight
                aria-hidden
                className="text-muted-foreground/35 size-3.5"
              />
            )}
          </li>
        );
      })}
    </ol>
  );
}
