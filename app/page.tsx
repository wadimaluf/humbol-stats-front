import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  Crosshair,
  Sparkles,
  Upload,
  Users,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

const FLOW = [
  {
    step: "01",
    title: "Cargar partido",
    description:
      "Pegás el link de Google Drive y marcás el minuto de kickoff. El video nunca se sube.",
    icon: Upload,
  },
  {
    step: "02",
    title: "Verificar cancha",
    description:
      "Revisás el recorte y la calibración que detecta el motor automáticamente.",
    icon: Crosshair,
  },
  {
    step: "03",
    title: "Asignar equipos",
    description:
      "Arrastrás los 10 jugadores detectados a su equipo y les ponés nombre.",
    icon: Users,
  },
  {
    step: "04",
    title: "Explorar estadísticas",
    description:
      "Distancia, velocidades, sprints, cobertura y mapas de calor por jugador.",
    icon: BarChart3,
  },
];

const SNAPSHOT = [
  { value: "10", label: "jugadores por partido" },
  { value: "8+", label: "km por jugador" },
  { value: "0", label: "archivos que subís" },
];

export default function Home() {
  return (
    <div className="flex flex-1 flex-col">
      <section className="relative isolate overflow-hidden">
        <div
          aria-hidden
          className="bg-pitch-grid pointer-events-none absolute inset-0 -z-10 opacity-50 [mask-image:radial-gradient(ellipse_65%_55%_at_50%_0%,black,transparent)]"
        />

        <div className="mx-auto flex w-full max-w-5xl flex-col items-center gap-7 px-4 pt-16 pb-14 text-center sm:pt-24 sm:pb-20">
          <span className="animate-rise border-primary/30 bg-primary/10 text-primary inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium">
            <Sparkles className="size-3.5" />
            Visión computacional para fútbol amateur
          </span>

          <h1 className="animate-rise font-display max-w-4xl text-[3.25rem] leading-[0.9] tracking-[0.01em] uppercase sm:text-7xl lg:text-8xl">
            Tu partido,
            <br />
            <span className="text-gradient-primary">convertido en datos</span>
          </h1>

          <p className="animate-rise text-muted-foreground max-w-2xl text-base sm:text-lg">
            Compartí el video de tu partido de fútbol 5/6 desde Google Drive y el
            motor de visión por computadora genera rendimiento físico por
            jugador: distancia, velocidad, sprints y mapas de calor.
          </p>

          <div className="animate-rise mt-1 flex flex-wrap items-center justify-center gap-2.5">
            <Button
              size="lg"
              className="rounded-full px-5 shadow-[0_0_30px_-10px_var(--primary)]"
              nativeButton={false}
              render={<Link href="/partidos/nuevo" />}
            >
              Cargar un partido
              <ArrowRight data-icon="inline-end" />
            </Button>
            <Button
              size="lg"
              variant="outline"
              className="bg-background/60 rounded-full px-5 backdrop-blur"
              nativeButton={false}
              render={<Link href="/partidos" />}
            >
              Ver partidos
            </Button>
          </div>

          <dl className="animate-rise mt-3 grid w-full max-w-2xl grid-cols-3 divide-x divide-border/70 rounded-2xl border border-border/60 bg-card/50 py-4 backdrop-blur-sm">
            {SNAPSHOT.map((item) => (
              <div key={item.label} className="flex flex-col items-center px-2">
                <dd className="font-display text-primary text-3xl leading-none sm:text-4xl">
                  {item.value}
                </dd>
                <dt className="text-muted-foreground mt-1 text-[0.68rem] leading-tight sm:text-xs">
                  {item.label}
                </dt>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="mx-auto w-full max-w-6xl px-4 pb-20">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-primary text-[0.68rem] font-semibold tracking-[0.28em] uppercase">
              Cómo funciona
            </p>
            <h2 className="font-display mt-1 text-3xl uppercase sm:text-4xl">
              De un video a un tablero
            </h2>
          </div>
          <p className="text-muted-foreground hidden text-sm sm:block">
            Cuatro pasos, sin instalar nada.
          </p>
        </div>

        <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {FLOW.map((item) => {
            const Icon = item.icon;
            return (
              <li key={item.step} className="group h-full">
                <Card className="bg-card/70 h-full backdrop-blur-sm transition-all duration-300 group-hover:-translate-y-1 group-hover:ring-primary/40">
                  <CardHeader>
                    <div className="flex items-start justify-between">
                      <span className="font-display text-primary/35 group-hover:text-primary text-4xl leading-none transition-colors duration-300">
                        {item.step}
                      </span>
                      <span className="bg-primary/10 text-primary flex size-8 items-center justify-center rounded-lg">
                        <Icon className="size-4" />
                      </span>
                    </div>
                    <CardTitle className="mt-3 text-[0.95rem]">
                      {item.title}
                    </CardTitle>
                    <CardDescription className="text-[0.8rem] leading-relaxed">
                      {item.description}
                    </CardDescription>
                  </CardHeader>
                </Card>
              </li>
            );
          })}
        </ol>

        <p className="text-muted-foreground mt-8 text-center text-sm">
          El procesamiento corre en la nube. Podés cerrar la página: cuando
          termina, el partido aparece con todas sus estadísticas.
        </p>
      </section>
    </div>
  );
}
