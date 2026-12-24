import Link from "next/link";
import type { ReactNode } from "react";
import { AlertTriangle, Inbox } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { cn } from "cn";

interface ErrorStateProps {
  title?: string;
  description: ReactNode;
  /** Same-page URL to retry the request. */
  retryHref?: string;
  retryLabel?: string;
  className?: string;
}

/** Consistent inline error for server-side data fetches. */
export function ErrorState({
  title = "No se pudieron cargar los datos",
  description,
  retryHref,
  retryLabel = "Reintentar",
  className,
}: ErrorStateProps) {
  return (
    <Alert variant="destructive" className={cn("bg-card/70", className)}>
      <AlertTriangle />
      <AlertTitle>{title}</AlertTitle>
      <AlertDescription>
        <p>{description}</p>
        {retryHref && (
          <p>
            <Link
              href={retryHref}
              className="text-foreground font-medium underline underline-offset-4"
            >
              {retryLabel}
            </Link>
          </p>
        )}
      </AlertDescription>
    </Alert>
  );
}

interface EmptyStateProps {
  title: string;
  description: string;
  actionHref?: string;
  actionLabel?: string;
  className?: string;
}

/** Consistent empty state for screens without data yet. */
export function EmptyState({
  title,
  description,
  actionHref,
  actionLabel,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "border-border/70 bg-card/40 flex flex-col items-center gap-3 rounded-2xl border border-dashed px-6 py-14 text-center backdrop-blur-sm",
        className,
      )}
    >
      <span className="bg-primary/10 text-primary ring-primary/20 flex size-12 items-center justify-center rounded-2xl ring-1">
        <Inbox className="size-5" />
      </span>
      <p className="font-heading text-base font-semibold">{title}</p>
      <p className="text-muted-foreground max-w-md text-sm">{description}</p>
      {actionHref && actionLabel && (
        <Button
          className="mt-2 rounded-full"
          variant="outline"
          nativeButton={false}
          render={<Link href={actionHref} />}
        >
          {actionLabel}
        </Button>
      )}
    </div>
  );
}

/** Shared container for page-level loading skeletons. */
export function PageSkeleton({
  maxWidth = "max-w-6xl",
  children,
}: {
  maxWidth?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "mx-auto flex w-full flex-col gap-6 px-4 py-10",
        maxWidth,
      )}
    >
      {children}
    </div>
  );
}
