"use client";

import { useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Activity,
  Gauge,
  Target,
  Zap,
  type LucideIcon,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import { AssetImage } from "@/components/app/asset-image";
import { EmptyState } from "@/components/app/data-states";
import { describeSprintAvailability } from "@/lib/format";
import type { PlayerStats, SprintEvent } from "@/lib/types";

interface Props {
  stats: PlayerStats[];
  sprints: SprintEvent[];
  sprintsAvailable: boolean;
  sprintsReason: string | null;
}

const CHART_TOOLTIP_STYLE = {
  backgroundColor: "var(--popover)",
  border: "1px solid var(--border)",
  borderRadius: "0.75rem",
  color: "var(--popover-foreground)",
  fontSize: "0.75rem",
  boxShadow: "0 18px 40px -20px rgb(0 0 0 / 0.45)",
} satisfies React.CSSProperties;

/** Step 4 of the flow: stats dashboard (tables, charts, heatmaps, sprints). */
export function StatsDashboard({
  stats,
  sprints,
  sprintsAvailable,
  sprintsReason,
}: Props) {
  if (stats.length === 0) {
    return (
      <EmptyState
        title="Sin estadísticas para este partido"
        description="El motor no generó estadísticas por jugador. Revisá la calibración de la cancha o volvé a procesar el video."
      />
    );
  }

  return (
    <Tabs defaultValue="resumen" className="flex flex-col gap-5">
      <DashboardKpis stats={stats} />

      <TabsList className="border-border/70 bg-card/60 h-auto max-w-full overflow-x-auto rounded-full border p-1 backdrop-blur-sm">
        <TabsTrigger
          value="resumen"
          className="rounded-full px-3 data-active:bg-primary data-active:text-primary-foreground"
        >
          Resumen
        </TabsTrigger>
        <TabsTrigger
          value="graficos"
          className="rounded-full px-3 data-active:bg-primary data-active:text-primary-foreground"
        >
          Gráficos
        </TabsTrigger>
        <TabsTrigger
          value="heatmaps"
          className="rounded-full px-3 data-active:bg-primary data-active:text-primary-foreground"
        >
          Mapas de calor
        </TabsTrigger>
        <TabsTrigger
          value="sprints"
          className="rounded-full px-3 data-active:bg-primary data-active:text-primary-foreground"
        >
          Sprints
        </TabsTrigger>
      </TabsList>

      <TabsContent value="resumen">
        <Card className="bg-card/75 backdrop-blur-sm">
          <CardHeader>
            <CardTitle>Rendimiento por jugador</CardTitle>
            <CardDescription>
              Distancia recorrida, velocidades, sprints y cobertura
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="flex flex-col gap-3 sm:hidden">
              {stats.map((p) => (
                <PlayerSummaryCard key={p.id} player={p} />
              ))}
            </ul>

            <div className="hidden overflow-x-auto sm:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Jugador</TableHead>
                    <TableHead>Equipo</TableHead>
                    <TableHead className="text-right">Min</TableHead>
                    <TableHead className="text-right">Distancia (km)</TableHead>
                    <TableHead className="text-right">Vel. prom (km/h)</TableHead>
                    <TableHead className="text-right">Vel. máx (km/h)</TableHead>
                    <TableHead className="text-right">Sprints</TableHead>
                    <TableHead className="text-right">Cobertura</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {stats.map((p) => (
                    <TableRow key={p.id}>
                      <TableCell className="font-medium">
                        <span className="inline-flex items-center gap-2">
                          <span className="bg-primary/15 size-1.5 rounded-full" />
                          {p.displayName ?? p.id}
                        </span>
                      </TableCell>
                      <TableCell>
                        <TeamBadge teamId={p.teamId} />
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {p.minutesPlayed}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {p.distanceKm}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {p.avgSpeedKmh}
                      </TableCell>
                      <TableCell className="text-right font-semibold tabular-nums">
                        {p.maxSpeedKmh}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {p.sprints}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {p.coveragePct}%
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      </TabsContent>

      <TabsContent value="graficos">
        <div className="grid gap-4 lg:grid-cols-2">
          <Card className="bg-card/75 min-w-0 backdrop-blur-sm">
            <CardHeader>
              <CardTitle>Distancia recorrida</CardTitle>
              <CardDescription>
                Kilómetros por jugador en el partido
              </CardDescription>
            </CardHeader>
            <CardContent className="h-80 w-full min-w-0 pt-2">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats} margin={{ left: -20, right: 8, top: 8 }}>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="var(--border)"
                  />
                  <XAxis
                    dataKey="id"
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                    tick={{ fill: "var(--muted-foreground)" }}
                  />
                  <YAxis
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                    tick={{ fill: "var(--muted-foreground)" }}
                  />
                  <Tooltip
                    cursor={{ fill: "var(--muted)", opacity: 0.35 }}
                    contentStyle={CHART_TOOLTIP_STYLE}
                  />
                  <Bar
                    dataKey="distanceKm"
                    name="Distancia (km)"
                    fill="var(--chart-1)"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={38}
                    isAnimationActive={false}
                  />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card className="bg-card/75 min-w-0 backdrop-blur-sm">
            <CardHeader>
              <CardTitle>Velocidad máxima</CardTitle>
              <CardDescription>Pico de cada jugador (km/h)</CardDescription>
            </CardHeader>
            <CardContent className="h-80 w-full min-w-0 pt-2">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats} margin={{ left: -20, right: 8, top: 8 }}>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="var(--border)"
                  />
                  <XAxis
                    dataKey="id"
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                    tick={{ fill: "var(--muted-foreground)" }}
                  />
                  <YAxis
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                    tick={{ fill: "var(--muted-foreground)" }}
                  />
                  <Tooltip
                    cursor={{ fill: "var(--muted)", opacity: 0.35 }}
                    contentStyle={CHART_TOOLTIP_STYLE}
                  />
                  <Bar
                    dataKey="maxSpeedKmh"
                    name="Vel. máxima (km/h)"
                    fill="var(--chart-2)"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={38}
                    isAnimationActive={false}
                  />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </div>
      </TabsContent>

      <TabsContent value="heatmaps">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {stats.map((p) => (
            <Card
              key={p.id}
              className="bg-card/75 group overflow-hidden backdrop-blur-sm transition-all duration-300 hover:-translate-y-0.5 hover:ring-primary/40"
            >
              <CardHeader className="flex-row items-center justify-between gap-2 pb-2">
                <CardTitle className="truncate text-sm">
                  {p.displayName ?? p.id}
                </CardTitle>
                <TeamBadge teamId={p.teamId} />
              </CardHeader>
              <CardContent>
                <AssetImage
                  src={p.heatmapUrl}
                  alt={`Heatmap de ${p.displayName ?? p.id}`}
                  className="border-border/70 w-full h-auto rounded-lg border transition-transform duration-500 group-hover:scale-[1.015]"
                  fallback={
                    <div className="border-border/70 bg-muted text-muted-foreground flex aspect-[4/3] w-full items-center justify-center rounded-lg border text-xs">
                      Heatmap no disponible
                    </div>
                  }
                />
              </CardContent>
            </Card>
          ))}
        </div>
      </TabsContent>

      <TabsContent value="sprints">
        {!sprintsAvailable ? (
          <EmptyState
            title="Sprints no disponibles"
            description={describeSprintAvailability(sprintsReason)}
          />
        ) : sprints.length === 0 ? (
          <EmptyState
            title="No se detectaron sprints"
            description="El partido está procesado, pero el motor no registró eventos de sprint."
          />
        ) : (
          <SprintsTable sprints={sprints} players={stats} />
        )}
      </TabsContent>
    </Tabs>
  );
}

function DashboardKpis({ stats }: { stats: PlayerStats[] }) {
  const kpis = useMemo(() => {
    const totalDistance = stats.reduce((sum, p) => sum + p.distanceKm, 0);
    const totalSprints = stats.reduce((sum, p) => sum + p.sprints, 0);
    const topSpeed = stats.reduce((best, p) => Math.max(best, p.maxSpeedKmh), 0);
    const avgCoverage =
      stats.reduce((sum, p) => sum + p.coveragePct, 0) / stats.length;
    const fastest = stats.find((p) => p.maxSpeedKmh === topSpeed);
    return { totalDistance, totalSprints, topSpeed, avgCoverage, fastest };
  }, [stats]);

  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <KpiTile
        icon={Activity}
        label="Distancia total"
        value={kpis.totalDistance.toFixed(1)}
        unit="km"
        hint={`${stats.length} jugadores`}
      />
      <KpiTile
        icon={Gauge}
        label="Velocidad máxima"
        value={kpis.topSpeed.toFixed(1)}
        unit="km/h"
        hint={
          kpis.fastest
            ? (kpis.fastest.displayName ?? kpis.fastest.id)
            : undefined
        }
      />
      <KpiTile
        icon={Zap}
        label="Sprints"
        value={kpis.totalSprints}
        unit="eventos"
        hint="detectados en el partido"
      />
      <KpiTile
        icon={Target}
        label="Cobertura media"
        value={kpis.avgCoverage.toFixed(0)}
        unit="%"
        hint="del espacio de juego"
      />
    </div>
  );
}

function KpiTile({
  icon: Icon,
  label,
  value,
  unit,
  hint,
}: {
  icon: LucideIcon;
  label: string;
  value: string | number;
  unit: string;
  hint?: string;
}) {
  return (
    <div className="border-border/70 bg-card/70 relative overflow-hidden rounded-2xl border p-3.5 backdrop-blur-sm sm:p-4">
      <div
        aria-hidden
        className="bg-primary/10 pointer-events-none absolute -top-8 -right-8 size-24 rounded-full blur-2xl"
      />
      <div className="flex items-center justify-between gap-2">
        <p className="text-muted-foreground text-[0.62rem] font-semibold tracking-[0.16em] uppercase sm:text-[0.68rem]">
          {label}
        </p>
        <Icon className="text-primary/70 size-4 shrink-0" />
      </div>
      <p className="mt-2 flex items-baseline gap-1">
        <span className="font-display text-4xl leading-none tabular-nums">
          {value}
        </span>
        <span className="text-muted-foreground text-xs font-medium">
          {unit}
        </span>
      </p>
      {hint && (
        <p className="text-muted-foreground mt-1 truncate text-xs">{hint}</p>
      )}
    </div>
  );
}

function TeamBadge({ teamId }: { teamId: string | null }) {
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

function PlayerSummaryCard({ player }: { player: PlayerStats }) {
  return (
    <li className="border-border/70 bg-card/60 rounded-xl border p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="font-medium">{player.displayName ?? player.id}</span>
        <TeamBadge teamId={player.teamId} />
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
        <Stat label="Minutos" value={player.minutesPlayed} />
        <Stat label="Distancia" value={`${player.distanceKm} km`} />
        <Stat label="Vel. prom." value={`${player.avgSpeedKmh} km/h`} />
        <Stat label="Vel. máx." value={`${player.maxSpeedKmh} km/h`} />
        <Stat label="Sprints" value={player.sprints} />
        <Stat label="Cobertura" value={`${player.coveragePct}%`} />
      </dl>
    </li>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="flex items-baseline justify-between gap-2">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-mono text-[0.8rem] font-medium tabular-nums">
        {value}
      </dd>
    </div>
  );
}

const SPRINT_PAGE_SIZE = 40;

type SprintSort = "time" | "speed" | "distance";

function SprintsTable({
  sprints,
  players,
}: {
  sprints: SprintEvent[];
  players: PlayerStats[];
}) {
  const names = new Map(players.map((p) => [p.id, p.displayName ?? p.id]));
  const hasYoutube = sprints.some((s) => s.youtubeUrl);
  const [playerFilter, setPlayerFilter] = useState("all");
  const [sort, setSort] = useState<SprintSort>("time");
  const [visibleCount, setVisibleCount] = useState(SPRINT_PAGE_SIZE);

  const playersWithSprints = useMemo(
    () => players.filter((p) => sprints.some((s) => s.playerId === p.id)),
    [players, sprints],
  );

  const fastest = useMemo(
    () => sprints.reduce((best, s) => (s.maxSpeedKmh > best.maxSpeedKmh ? s : best)),
    [sprints],
  );
  const longest = useMemo(
    () => sprints.reduce((best, s) => (s.distanceM > best.distanceM ? s : best)),
    [sprints],
  );

  const filtered = useMemo(() => {
    const subset =
      playerFilter === "all"
        ? sprints
        : sprints.filter((s) => s.playerId === playerFilter);
    return [...subset].sort((a, b) => {
      if (sort === "speed") return b.maxSpeedKmh - a.maxSpeedKmh;
      if (sort === "distance") return b.distanceM - a.distanceM;
      return a.startSec - b.startSec;
    });
  }, [sprints, playerFilter, sort]);

  const visible = filtered.slice(0, visibleCount);

  function changePlayer(value: string) {
    setPlayerFilter(value);
    setVisibleCount(SPRINT_PAGE_SIZE);
  }

  function changeSort(value: SprintSort) {
    setSort(value);
    setVisibleCount(SPRINT_PAGE_SIZE);
  }

  return (
    <Card className="bg-card/75 backdrop-blur-sm">
      <CardHeader>
        <CardTitle>Sprints detectados</CardTitle>
        <CardDescription>Marcas de tiempo desde el kickoff</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <SprintSummary label="Sprints" value={sprints.length} />
          <SprintSummary label="Jugadores" value={playersWithSprints.length} />
          <SprintSummary
            label="Más rápido"
            value={`${fastest.maxSpeedKmh} km/h`}
            hint={names.get(fastest.playerId)}
          />
          <SprintSummary
            label="Más largo"
            value={`${longest.distanceM} m`}
            hint={names.get(longest.playerId)}
          />
        </div>

        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-wrap gap-3">
            <label className="flex flex-col gap-1 text-xs">
              <span className="text-muted-foreground">Jugador</span>
              <select
                value={playerFilter}
                onChange={(e) => changePlayer(e.target.value)}
                className="border-input bg-card h-8 rounded-full border px-3 text-sm text-foreground"
              >
                <option value="all">Todos</option>
                {playersWithSprints.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.displayName ?? p.id}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-xs">
              <span className="text-muted-foreground">Ordenar por</span>
              <select
                value={sort}
                onChange={(e) => changeSort(e.target.value as SprintSort)}
                className="border-input bg-card h-8 rounded-full border px-3 text-sm text-foreground"
              >
                <option value="time">Momento</option>
                <option value="speed">Velocidad</option>
                <option value="distance">Distancia</option>
              </select>
            </label>
          </div>
          <p className="text-muted-foreground text-sm tabular-nums">
            {filtered.length === sprints.length
              ? `${sprints.length} sprints`
              : `${filtered.length} de ${sprints.length} sprints`}
          </p>
        </div>

        <ul className="flex flex-col gap-2 sm:hidden">
          {visible.map((s) => (
            <SprintCard
              key={`${s.id}-${s.startSec}`}
              sprint={s}
              name={names.get(s.playerId) ?? s.playerId}
            />
          ))}
        </ul>

        <div className="hidden overflow-x-auto sm:block">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Momento</TableHead>
                <TableHead>Jugador</TableHead>
                <TableHead className="text-right">Duración</TableHead>
                <TableHead className="text-right">Distancia</TableHead>
                <TableHead className="text-right">Vel. máx</TableHead>
                <TableHead className="text-right">Vel. media</TableHead>
                {hasYoutube && <TableHead>Video</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {visible.map((s) => (
                <TableRow key={`${s.id}-${s.startSec}`}>
                  <TableCell className="font-mono text-[0.8rem] tabular-nums">
                    {s.startClock}
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-medium">
                        {names.get(s.playerId) ?? s.playerId}
                      </span>
                      <SprintRecordBadges sprint={s} />
                    </div>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {s.durationSec.toFixed(2)} s
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {s.distanceM} m
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {s.maxSpeedKmh} km/h
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {s.meanSpeedKmh} km/h
                  </TableCell>
                  {hasYoutube && (
                    <TableCell>
                      {s.youtubeUrl ? (
                        <a
                          href={s.youtubeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-primary font-medium underline underline-offset-4"
                        >
                          Ver momento
                        </a>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>

        {visible.length < filtered.length && (
          <div className="flex justify-center">
            <Button
              variant="outline"
              className="rounded-full"
              onClick={() => setVisibleCount((n) => n + SPRINT_PAGE_SIZE)}
            >
              Ver más ({filtered.length - visible.length} restantes)
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function SprintSummary({
  label,
  value,
  hint,
}: {
  label: string;
  value: string | number;
  hint?: string;
}) {
  return (
    <div className="border-border/70 bg-card/60 rounded-xl border px-3 py-2">
      <p className="text-muted-foreground text-[0.62rem] font-semibold tracking-[0.16em] uppercase">
        {label}
      </p>
      <p className="font-display mt-0.5 text-2xl leading-none tabular-nums">
        {value}
      </p>
      {hint && (
        <p className="text-muted-foreground mt-1 truncate text-xs">{hint}</p>
      )}
    </div>
  );
}

function SprintRecordBadges({ sprint }: { sprint: SprintEvent }) {
  if (!sprint.isFastest && !sprint.isLongest) {
    return null;
  }
  return (
    <>
      {sprint.isFastest && (
        <Badge
          variant="outline"
          className="border-warning/40 bg-warning/10 text-warning"
        >
          Récord de velocidad
        </Badge>
      )}
      {sprint.isLongest && (
        <Badge
          variant="outline"
          className="border-warning/40 bg-warning/10 text-warning"
        >
          Récord de distancia
        </Badge>
      )}
    </>
  );
}

function SprintCard({ sprint, name }: { sprint: SprintEvent; name: string }) {
  return (
    <li className="border-border/70 bg-card/60 rounded-xl border p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="font-medium">{name}</span>
        <span className="text-muted-foreground font-mono text-[0.8rem] tabular-nums">
          {sprint.startClock}
        </span>
      </div>
      {(sprint.isFastest || sprint.isLongest) && (
        <div className="mt-1 flex flex-wrap gap-1">
          <SprintRecordBadges sprint={sprint} />
        </div>
      )}
      <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
        <Stat label="Duración" value={`${sprint.durationSec.toFixed(2)} s`} />
        <Stat label="Distancia" value={`${sprint.distanceM} m`} />
        <Stat label="Vel. máx" value={`${sprint.maxSpeedKmh} km/h`} />
        <Stat label="Vel. media" value={`${sprint.meanSpeedKmh} km/h`} />
      </dl>
      {sprint.youtubeUrl && (
        <a
          href={sprint.youtubeUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="text-primary mt-2 inline-block text-sm font-medium underline underline-offset-4"
        >
          Ver momento
        </a>
      )}
    </li>
  );
}
