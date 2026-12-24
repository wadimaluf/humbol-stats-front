"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  Maximize2,
  RotateCcw,
  Shield,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { cn } from "cn";
import { AssetImage } from "@/components/app/asset-image";
import { TeamBadge } from "@/components/app/team-badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { PlayerStats, Team } from "@/lib/types";

type AttackDirection = "left" | "right";
type HeatmapSize = "sm" | "md" | "lg";

interface TeamGroup {
  key: string;
  teamId: string | null;
  players: PlayerStats[];
}

interface TeamSectors {
  defensive: number;
  middle: number;
  attacking: number;
}

const EMPTY_TEAMS: Team[] = [];
const UNASSIGNED_GROUP = "__unassigned__";

const SIZE_OPTIONS: { value: HeatmapSize; label: string }[] = [
  { value: "sm", label: "Chica" },
  { value: "md", label: "Media" },
  { value: "lg", label: "Grande" },
];

const GRID_CLASS: Record<HeatmapSize, string> = {
  sm: "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4",
  md: "grid-cols-1 sm:grid-cols-2 xl:grid-cols-3",
  lg: "grid-cols-1 lg:grid-cols-2",
};

/**
 * Every individual heatmap PNG is 1492x951 with the pitch at these pixel
 * bounds. Cropping with CSS hides the baked-in title, caption and colorbar
 * so the card only shows the pitch itself.
 */
const HEATMAP_CROP = {
  imageWidth: 1492,
  imageHeight: 951,
  left: 16,
  top: 174,
  width: 1306,
  height: 722,
} as const;

const PITCH_BOX_STYLE: CSSProperties = {
  aspectRatio: `${HEATMAP_CROP.width} / ${HEATMAP_CROP.height}`,
};

const PITCH_IMAGE_STYLE: CSSProperties = {
  width: `${(HEATMAP_CROP.imageWidth / HEATMAP_CROP.width) * 100}%`,
  left: `${(-HEATMAP_CROP.left / HEATMAP_CROP.width) * 100}%`,
  top: `${(-HEATMAP_CROP.top / HEATMAP_CROP.height) * 100}%`,
};

const MIN_ZOOM = 1;
const MAX_ZOOM = 3;
const ZOOM_STEP = 0.5;

interface Props {
  stats: PlayerStats[];
  /** Pitch length in metres, used to centre the attack-direction heuristic. */
  pitchLengthM?: number;
  /** Team metadata, used for custom group names. */
  teams?: Team[];
}

/**
 * Attack direction is not exported by the backend yet. Infer it from the
 * average position of each assigned team: the team whose players sit deeper
 * defends the left goal and attacks to the right (and vice versa). With no
 * team data, fall back to the whole group's average position; the operator
 * can always flip the arrows with the "Invertir ataque" control.
 */
function computeAttackDirections(
  players: PlayerStats[],
  pitchLengthM: number,
): { directions: Map<string, AttackDirection>; hasTeamOrientation: boolean } {
  const centerX =
    (Number.isFinite(pitchLengthM) && pitchLengthM > 0 ? pitchLengthM : 29) /
    2;
  const teamSums = new Map<string, { sumX: number; weight: number }>();
  let totalSumX = 0;
  let totalWeight = 0;

  for (const player of players) {
    const meanX = player.position?.meanXM;
    if (typeof meanX !== "number" || !Number.isFinite(meanX)) continue;
    const weight = Math.max(
      player.spanSeconds || player.visibleSeconds || 0,
      1,
    );
    totalSumX += meanX * weight;
    totalWeight += weight;
    if (player.teamId) {
      const current = teamSums.get(player.teamId) ?? {
        sumX: 0,
        weight: 0,
      };
      current.sumX += meanX * weight;
      current.weight += weight;
      teamSums.set(player.teamId, current);
    }
  }

  const teams = [...teamSums.entries()]
    .map(([id, values]) => ({
      id,
      meanX: values.sumX / values.weight,
    }))
    .filter((team) => Number.isFinite(team.meanX))
    .sort((a, b) => a.meanX - b.meanX);

  const teamDirections = new Map<string, AttackDirection>();
  if (teams.length === 2) {
    teamDirections.set(teams[0].id, "right");
    teamDirections.set(teams[1].id, "left");
  } else {
    for (const team of teams) {
      teamDirections.set(team.id, team.meanX < centerX ? "right" : "left");
    }
  }

  const fallbackDirection: AttackDirection =
    totalWeight > 0 && totalSumX / totalWeight > centerX ? "left" : "right";
  const directions = new Map<string, AttackDirection>();
  for (const player of players) {
    directions.set(
      player.id,
      (player.teamId && teamDirections.get(player.teamId)) ||
        fallbackDirection,
    );
  }

  return { directions, hasTeamOrientation: teams.length > 0 };
}

function groupPlayersByTeam(stats: PlayerStats[], teams: Team[]): TeamGroup[] {
  const buckets = new Map<string, PlayerStats[]>();
  for (const player of stats) {
    const key = player.teamId ?? UNASSIGNED_GROUP;
    const bucket = buckets.get(key);
    if (bucket) bucket.push(player);
    else buckets.set(key, [player]);
  }

  const orderedKeys: string[] = [];
  for (const id of ["A", "B", ...teams.map((team) => team.id)]) {
    if (buckets.has(id) && !orderedKeys.includes(id)) orderedKeys.push(id);
  }
  for (const key of buckets.keys()) {
    if (key !== UNASSIGNED_GROUP && !orderedKeys.includes(key)) {
      orderedKeys.push(key);
    }
  }
  if (buckets.has(UNASSIGNED_GROUP)) orderedKeys.push(UNASSIGNED_GROUP);

  return orderedKeys.map((key) => ({
    key,
    teamId: key === UNASSIGNED_GROUP ? null : key,
    players: buckets.get(key) ?? [],
  }));
}

function teamLabel(teamId: string | null, teams: Team[]): string {
  if (!teamId) return "Sin equipo asignado";
  const customName = teams.find((team) => team.id === teamId)?.name?.trim();
  return customName || `Equipo ${teamId}`;
}

/**
 * Average occupancy per third weighted by tracked time. The backend stores
 * thirds by pitch x (left / middle / right); swap defensive/attacking when the
 * team attacks to the left so the labels match its actual direction.
 */
function computeTeamSectors(
  players: PlayerStats[],
  direction: AttackDirection,
): TeamSectors | null {
  let defensiveSum = 0;
  let middleSum = 0;
  let attackingSum = 0;
  let weightSum = 0;

  for (const player of players) {
    const thirds = player.thirdsPct;
    if (!thirds) continue;
    const left = Number(thirds.defensive) || 0;
    const middle = Number(thirds.middle) || 0;
    const right = Number(thirds.attacking) || 0;
    if (left + middle + right <= 0) continue;

    const weight = Math.max(
      player.spanSeconds || player.visibleSeconds || 0,
      1,
    );
    const [defensive, attacking] =
      direction === "right" ? [left, right] : [right, left];
    defensiveSum += defensive * weight;
    middleSum += middle * weight;
    attackingSum += attacking * weight;
    weightSum += weight;
  }

  const total = defensiveSum + middleSum + attackingSum;
  if (weightSum === 0 || total <= 0) return null;

  const defensive = Math.round((defensiveSum / total) * 100);
  const attacking = Math.round((attackingSum / total) * 100);
  const middle = Math.max(0, 100 - defensive - attacking);
  return { defensive, middle, attacking };
}

export function HeatmapGallery({
  stats,
  pitchLengthM = 29,
  teams = EMPTY_TEAMS,
}: Props) {
  const [size, setSize] = useState<HeatmapSize>("md");
  const [inverted, setInverted] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [zoom, setZoom] = useState(MIN_ZOOM);
  const [dragging, setDragging] = useState(false);

  const scrollRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    scrollLeft: number;
    scrollTop: number;
  } | null>(null);

  const { directions, hasTeamOrientation } = useMemo(
    () => computeAttackDirections(stats, pitchLengthM),
    [stats, pitchLengthM],
  );
  const groups = useMemo(
    () => groupPlayersByTeam(stats, teams),
    [stats, teams],
  );

  const activePlayer =
    activeId === null ? null : (stats.find((p) => p.id === activeId) ?? null);

  function directionFor(playerId: string): AttackDirection {
    const base = directions.get(playerId) ?? "right";
    if (!inverted) return base;
    return base === "left" ? "right" : "left";
  }

  function openPlayer(playerId: string) {
    setActiveId(playerId);
    setZoom(MIN_ZOOM);
  }

  function handleOpenChange(open: boolean) {
    if (!open) {
      setActiveId(null);
      setZoom(MIN_ZOOM);
      dragRef.current = null;
      setDragging(false);
    }
  }

  function changeZoom(delta: number) {
    setZoom((current) =>
      Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, current + delta)),
    );
  }

  useEffect(() => {
    const container = scrollRef.current;
    if (!container) return;
    const frame = requestAnimationFrame(() => {
      container.scrollLeft =
        (container.scrollWidth - container.clientWidth) / 2;
      container.scrollTop = (container.scrollHeight - container.clientHeight) / 2;
    });
    return () => cancelAnimationFrame(frame);
  }, [activeId, zoom]);

  function handlePointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (event.pointerType !== "mouse" || zoom <= MIN_ZOOM || event.button !== 0) {
      return;
    }
    const container = scrollRef.current;
    if (!container) return;
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      scrollLeft: container.scrollLeft,
      scrollTop: container.scrollTop,
    };
    container.setPointerCapture(event.pointerId);
    setDragging(true);
  }

  function handlePointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    const container = scrollRef.current;
    if (!drag || !container || drag.pointerId !== event.pointerId) return;
    container.scrollLeft = drag.scrollLeft - (event.clientX - drag.startX);
    container.scrollTop = drag.scrollTop - (event.clientY - drag.startY);
  }

  function handlePointerEnd(event: ReactPointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const container = scrollRef.current;
    if (container?.hasPointerCapture(drag.pointerId)) {
      container.releasePointerCapture(drag.pointerId);
    }
    dragRef.current = null;
    setDragging(false);
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-muted-foreground max-w-xl text-xs leading-relaxed">
          Los heatmaps están agrupados por equipo. La barra de cada grupo resume
          su presencia por zona; la flecha indica el arco de ataque estimado
          {hasTeamOrientation
            ? " según la posición media de cada equipo."
            : " por la posición media; asigná equipos en Roster para calcularlo por equipo."}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Tamaño de los heatmaps"
            className="border-border/70 bg-card/60 flex items-center gap-0.5 rounded-full border p-0.5"
          >
            {SIZE_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                aria-pressed={size === option.value}
                onClick={() => setSize(option.value)}
                className={cn(
                  "rounded-full px-2.5 py-1 text-xs font-medium transition-colors",
                  size === option.value
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {option.label}
              </button>
            ))}
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="rounded-full"
            aria-pressed={inverted}
            onClick={() => setInverted((value) => !value)}
            title="Invierte el sentido de ataque de todos los jugadores"
          >
            <ArrowLeftRight className="size-3.5" />
            Invertir ataque
          </Button>
        </div>
      </div>

      <div className="flex flex-col gap-5">
        {groups.map((group) => {
          const direction = directionFor(group.players[0].id);
          const sectors = computeTeamSectors(group.players, direction);
          const label = teamLabel(group.teamId, teams);
          const headingId = `heatmaps-team-${(group.teamId ?? "unassigned").replace(/[^a-zA-Z0-9_-]/g, "-")}`;
          return (
            <section
              key={group.key}
              aria-labelledby={headingId}
              className={cn(
                "rounded-2xl border p-3 sm:p-4",
                group.teamId === "A"
                  ? "border-rose-400/25 bg-rose-500/[0.035]"
                  : group.teamId === "B"
                    ? "border-sky-400/25 bg-sky-500/[0.035]"
                    : "border-border/70 bg-card/30",
              )}
            >
              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  {group.teamId && <TeamBadge teamId={group.teamId} />}
                  <h3
                    id={headingId}
                    className="font-heading truncate text-base font-semibold sm:text-lg"
                  >
                    {label}
                  </h3>
                  <span className="text-muted-foreground text-xs">
                    {group.players.length}{" "}
                    {group.players.length === 1 ? "jugador" : "jugadores"}
                  </span>
                </div>
                {sectors && (
                  <TeamSectorsSummary
                    sectors={sectors}
                    direction={direction}
                  />
                )}
              </div>

              <div className={cn("mt-4 grid gap-4", GRID_CLASS[size])}>
                {group.players.map((player) => (
                  <HeatmapCard
                    key={player.id}
                    player={player}
                    direction={directionFor(player.id)}
                    onOpen={openPlayer}
                  />
                ))}
              </div>
            </section>
          );
        })}
      </div>

      <Dialog open={activePlayer !== null} onOpenChange={handleOpenChange}>
        {activePlayer && (
          <DialogContent className="w-[calc(100%-1.5rem)] gap-0 overflow-hidden p-0 sm:max-w-5xl">
            <DialogHeader className="gap-1 border-b px-4 py-3 pr-12 sm:px-5">
              <div className="flex flex-wrap items-center gap-2">
                <DialogTitle className="text-base font-semibold">
                  {activePlayer.displayName ?? activePlayer.id}
                </DialogTitle>
                <TeamBadge teamId={activePlayer.teamId} />
              </div>
              <DialogDescription className="text-xs">
                Heatmap · {activePlayer.coveragePct}% de cobertura ·{" "}
                {activePlayer.distanceKm} km
              </DialogDescription>
            </DialogHeader>

            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-5">
              <div className="min-w-0 flex-1 basis-52">
                <AttackDirectionBar
                  direction={directionFor(activePlayer.id)}
                  compact={false}
                />
              </div>
              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  variant="outline"
                  size="icon-sm"
                  className="rounded-full"
                  onClick={() => changeZoom(-ZOOM_STEP)}
                  disabled={zoom <= MIN_ZOOM}
                  aria-label="Reducir zoom"
                >
                  <ZoomOut />
                </Button>
                <span
                  aria-live="polite"
                  className="w-12 text-center font-mono text-xs tabular-nums"
                >
                  {Math.round(zoom * 100)}%
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="icon-sm"
                  className="rounded-full"
                  onClick={() => changeZoom(ZOOM_STEP)}
                  disabled={zoom >= MAX_ZOOM}
                  aria-label="Aumentar zoom"
                >
                  <ZoomIn />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  className="rounded-full"
                  onClick={() => setZoom(MIN_ZOOM)}
                  disabled={zoom === MIN_ZOOM}
                  aria-label="Restablecer zoom"
                >
                  <RotateCcw />
                </Button>
              </div>
            </div>

            <div
              ref={scrollRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerEnd}
              onPointerCancel={handlePointerEnd}
              onDoubleClick={() =>
                setZoom((current) => (current > MIN_ZOOM ? MIN_ZOOM : 2))
              }
              className={cn(
                "relative mx-4 mb-4 max-h-[68vh] touch-pan-x touch-pan-y select-none overflow-auto rounded-xl border border-border/70 bg-black/25 sm:mx-5 sm:mb-5",
                zoom > MIN_ZOOM
                  ? dragging
                    ? "cursor-grabbing"
                    : "cursor-grab"
                  : "cursor-zoom-in",
              )}
            >
              <div
                style={{ width: `${zoom * 100}%` }}
                className="relative"
              >
                <PitchHeatmap
                  src={activePlayer.heatmapUrl}
                  alt={`Heatmap ampliado de ${activePlayer.displayName ?? activePlayer.id}`}
                  className="rounded-none border-0"
                />
              </div>
            </div>
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}

function HeatmapCard({
  player,
  direction,
  onOpen,
}: {
  player: PlayerStats;
  direction: AttackDirection;
  onOpen: (playerId: string) => void;
}) {
  const name = player.displayName ?? player.id;
  return (
    <Card className="bg-card/75 group overflow-hidden backdrop-blur-sm transition-all duration-300 hover:-translate-y-0.5 hover:ring-primary/40">
      <CardHeader className="flex-row items-center justify-between gap-2 pb-2">
        <CardTitle className="truncate text-sm">{name}</CardTitle>
        <TeamBadge teamId={player.teamId} />
      </CardHeader>
      <CardContent className="flex flex-col gap-2">
        <button
          type="button"
          disabled={!player.heatmapUrl}
          onClick={() => onOpen(player.id)}
          aria-label={
            player.heatmapUrl
              ? `Ampliar heatmap de ${name}`
              : `Heatmap de ${name} no disponible`
          }
          className={cn(
            "group/pitch relative block w-full rounded-lg outline-none transition-transform duration-300 focus-visible:ring-3 focus-visible:ring-ring/50",
            player.heatmapUrl
              ? "cursor-zoom-in active:scale-[0.995]"
              : "cursor-default",
          )}
        >
          <PitchHeatmap src={player.heatmapUrl} alt={`Heatmap de ${name}`} />
          {player.heatmapUrl && (
            <span
              aria-hidden
              className="pointer-events-none absolute top-2 right-2 rounded-full bg-black/55 p-1.5 text-white opacity-0 shadow-sm backdrop-blur-sm transition-opacity group-hover/pitch:opacity-100 group-focus-visible/pitch:opacity-100"
            >
              <Maximize2 className="size-3.5" />
            </span>
          )}
        </button>
        <AttackDirectionBar direction={direction} />
      </CardContent>
    </Card>
  );
}

function TeamSectorsSummary({
  sectors,
  direction,
}: {
  sectors: TeamSectors;
  direction: AttackDirection;
}) {
  const attacksLeft = direction === "left";
  const ariaLabel = `Presencia por zona del equipo: defensa ${sectors.defensive}%, medio ${sectors.middle}%, ataque ${sectors.attacking}%. Ataca hacia el arco ${attacksLeft ? "izquierdo" : "derecho"}.`;
  return (
    <div
      role="img"
      aria-label={ariaLabel}
      title={ariaLabel}
      className="w-full min-w-0 sm:w-64 sm:shrink-0"
    >
      <div className="text-muted-foreground mb-1 flex items-center justify-between gap-2 text-[0.65rem]">
        <span>Presencia por zona</span>
        <span className="inline-flex items-center gap-1">
          {attacksLeft ? (
            <ArrowLeft className="size-3" />
          ) : (
            <ArrowRight className="size-3" />
          )}
          Ataca {attacksLeft ? "izquierda" : "derecha"}
        </span>
      </div>
      <div className="bg-muted/80 flex h-2 overflow-hidden rounded-full">
        <span
          className="bg-sky-500/75"
          style={{ width: `${sectors.defensive}%` }}
        />
        <span
          className="bg-amber-400/80"
          style={{ width: `${sectors.middle}%` }}
        />
        <span
          className="bg-rose-500/75"
          style={{ width: `${sectors.attacking}%` }}
        />
      </div>
      <div className="mt-1.5 flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[0.65rem] tabular-nums">
        <span className="inline-flex items-center gap-1">
          <span className="size-1.5 rounded-full bg-sky-500/75" />
          Defensa {sectors.defensive}%
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="size-1.5 rounded-full bg-amber-400/80" />
          Medio {sectors.middle}%
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="size-1.5 rounded-full bg-rose-500/75" />
          Ataque {sectors.attacking}%
        </span>
      </div>
    </div>
  );
}

function PitchHeatmap({
  src,
  alt,
  className,
}: {
  src: string | null;
  alt: string;
  className?: string;
}) {
  return (
    <div
      style={PITCH_BOX_STYLE}
      className={cn(
        "relative w-full overflow-hidden rounded-lg border border-border/70 bg-[#0d1520]",
        className,
      )}
    >
      <AssetImage
        src={src}
        alt={alt}
        className="pointer-events-none absolute max-w-none select-none"
        style={PITCH_IMAGE_STYLE}
        draggable={false}
        fallback={
          <div className="bg-muted text-muted-foreground absolute inset-0 flex items-center justify-center text-xs">
            Heatmap no disponible
          </div>
        }
      />
    </div>
  );
}

function AttackDirectionBar({
  direction,
  compact = true,
}: {
  direction: AttackDirection;
  compact?: boolean;
}) {
  const attacksLeft = direction === "left";
  const tooltip = `Ataca hacia el arco ${attacksLeft ? "izquierdo" : "derecho"} y defiende el arco ${attacksLeft ? "derecho" : "izquierdo"}`;
  const iconClass = compact ? "size-3" : "size-3.5";
  const inactiveClass =
    "border-border/60 bg-card/50 text-muted-foreground";
  const activeClass =
    "border-primary/40 bg-primary/15 text-primary";

  return (
    <div
      role="img"
      aria-label={tooltip}
      title={tooltip}
      className={cn(
        "flex w-full items-center gap-2",
        compact ? "text-[0.65rem]" : "text-xs",
      )}
    >
      <span
        className={cn(
          "inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 font-medium",
          attacksLeft ? activeClass : inactiveClass,
        )}
      >
        {attacksLeft ? (
          <ArrowLeft className={iconClass} />
        ) : (
          <Shield className={iconClass} />
        )}
        {attacksLeft ? "Ataque" : "Defensa"}
      </span>
      <span aria-hidden className="bg-border h-px min-w-2 flex-1" />
      <span
        className={cn(
          "inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 font-medium",
          attacksLeft ? inactiveClass : activeClass,
        )}
      >
        {attacksLeft ? "Defensa" : "Ataque"}
        {attacksLeft ? (
          <Shield className={iconClass} />
        ) : (
          <ArrowRight className={iconClass} />
        )}
      </span>
    </div>
  );
}
