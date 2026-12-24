import { Badge } from "@/components/ui/badge";

/** Team pill used across the dashboard tables, cards and heatmap viewer. */
export function TeamBadge({ teamId }: { teamId: string | null }) {
  if (!teamId) {
    return <span className="text-muted-foreground text-xs">Sin asignar</span>;
  }
  const isA = teamId === "A";
  return (
    <Badge
      variant="outline"
      className={
        isA
          ? "border-rose-400/40 bg-rose-500/10 text-rose-600 dark:text-rose-300"
          : "border-sky-400/40 bg-sky-500/10 text-sky-600 dark:text-sky-300"
      }
    >
      {teamId}
    </Badge>
  );
}
