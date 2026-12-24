"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Loader2, RotateCcw } from "lucide-react";

import { Button } from "@/components/ui/button";
import { getDriveToken, preloadDriveAuth } from "@/lib/google-drive";

// El kernel puede esperar en la cola de Kaggle, así que el token tiene que
// arrancar con casi toda su vida: no lo reutilizamos si ya lleva un rato.
const TOKEN_TTL_FOR_RETRY_MS = 50 * 60 * 1000;

interface RetryDownloadButtonProps {
  matchId: string;
  label?: string;
  /** Pide confirmación antes de disparar (reprocesar un partido terminado). */
  confirmMessage?: string;
}

/**
 * Relanza el procesamiento de un partido sin pedir el formulario de nuevo.
 *
 * El backend guarda la carpeta, los trims y el modo de calibración; lo único
 * que falta es un token de Drive fresco, que Google emite en silencio porque
 * el usuario ya dio el consentimiento. Sirve para un run que falló y también
 * para reprocesar un partido terminado (por ejemplo, al sumar una etapa nueva
 * al pipeline).
 */
export function RetryDownloadButton({
  matchId,
  label = "Reintentar descarga y procesamiento",
  confirmMessage,
}: RetryDownloadButtonProps) {
  const router = useRouter();
  const pathname = usePathname();
  const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
  const [working, setWorking] = useState(false);
  const [hint, setHint] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Google Identity Services tiene que estar cargado antes del click: si el
  // pedido de token arranca después de un await, el navegador bloquea la
  // ventana de Google.
  useEffect(() => {
    preloadDriveAuth().catch(() => {
      /* el error real aparece cuando el operador hace click */
    });
  }, []);

  const handleClick = async () => {
    if (confirmMessage && !window.confirm(confirmMessage)) return;

    if (!clientId) {
      setError("Falta NEXT_PUBLIC_GOOGLE_CLIENT_ID en el front.");
      return;
    }

    setWorking(true);
    setError(null);
    setHint(null);
    try {
      const token = await getDriveToken(clientId, {
        minRemainingMs: TOKEN_TTL_FOR_RETRY_MS,
      });

      // Render Free devuelve 429 mientras despierta; el 429 garantiza que el
      // pedido no se procesó, así que reintentar no duplica el run.
      let response: Response | null = null;
      for (let attempt = 0; attempt < 3; attempt += 1) {
        response = await fetch(
          `/v2/matches/${encodeURIComponent(matchId)}/retry-download`,
          {
            method: "POST",
            headers: { Authorization: `Bearer ${token}` },
          },
        );
        if (response.status !== 429 || attempt === 2) break;
        setHint("El servidor estaba dormido. Despertándolo…");
        await new Promise((resolve) => setTimeout(resolve, 2000 * (attempt + 1)));
      }

      const body = await response!.json().catch(() => null);
      if (!response!.ok) {
        throw new Error(
          (body as { detail?: string } | null)?.detail ?? `HTTP ${response!.status}`,
        );
      }

      const cargaHref = `/partidos/${encodeURIComponent(matchId)}/carga`;
      if (pathname?.endsWith("/carga")) {
        router.refresh();
      } else {
        router.push(cargaHref);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "No pudimos relanzar el procesamiento.",
      );
    } finally {
      setWorking(false);
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <Button onClick={handleClick} disabled={working} className="self-start rounded-full">
        {working ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Relanzando…
          </>
        ) : (
          <>
            <RotateCcw className="mr-2 h-4 w-4" />
            {label}
          </>
        )}
      </Button>
      {hint && !error && <p className="text-muted-foreground text-sm">{hint}</p>}
      {error && <p className="text-destructive text-sm">{error}</p>}
    </div>
  );
}
