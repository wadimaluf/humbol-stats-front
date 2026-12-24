"use client";

import { useRef, useState } from "react";
import { DriveFolderPicker } from "@/components/app/DriveFolderPicker";
import {
  LandmarkEditor,
  type LandmarkOption,
  type LandmarkPoint,
} from "@/components/app/landmark-editor";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { getDriveToken } from "@/lib/google-drive";
import { Loader2, CheckCircle, AlertCircle } from "lucide-react";
import { cn } from "cn";

interface DriveFolder {
  id: string;
  url: string;
}

interface DriveFrame {
  src: string;
  videoName: string;
  options: LandmarkOption[];
  size: { width: number; height: number };
}

interface DriveFrameResponse {
  video_name: string;
  media_type: string;
  image_base64: string;
  landmarks?: LandmarkOption[];
}

interface CreateMatchResponse {
  match_id: string;
}

// El token dura una hora y lo usa el kernel de Kaggle cuando arranca (cola
// incluida), así que al enviar pedimos uno con casi toda su vida por delante.
const TOKEN_TTL_FOR_SUBMIT_MS = 50 * 60 * 1000;
const DRIVE_FRAME_TIMEOUT_MS = 30 * 1000;

function errorMessage(error: unknown): string {
  return error instanceof Error && error.message ? error.message : "";
}

/** Read a response once, so a non-JSON error page still reports its status. */
async function readBody(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/** FastAPI sends `detail` as a string or as a list of validation objects. */
function errorDetail(body: unknown, status: number): string {
  const detail =
    body && typeof body === "object" && "detail" in body
      ? (body as { detail?: unknown }).detail
      : undefined;
  if (typeof detail === "string" && detail) return detail;
  if (Array.isArray(detail)) {
    const messages = detail
      .map((item) =>
        item && typeof item === "object" && "msg" in item
          ? String((item as { msg?: unknown }).msg ?? "")
          : "",
      )
      .filter(Boolean);
    if (messages.length > 0) return messages.join("; ");
  }
  return `HTTP ${status}`;
}

export default function NuevoPartidoPage() {
  const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
  const apiKey = process.env.NEXT_PUBLIC_GOOGLE_API_KEY;
  const appId = process.env.NEXT_PUBLIC_GOOGLE_APP_ID;

  const [folder, setFolder] = useState<DriveFolder | null>(null);
  const [matchName, setMatchName] = useState("");
  const [trimStart, setTrimStart] = useState("0");
  const [trimEndInLast, setTrimEndInLast] = useState("");
  const [calibration, setCalibration] = useState<"auto" | "fixed" | "landmarks">("auto");
  const [status, setStatus] = useState<"idle" | "authorizing" | "creating" | "success" | "error">("idle");
  const [message, setMessage] = useState("");
  const [matchId, setMatchId] = useState<string | null>(null);
  const [frame, setFrame] = useState<DriveFrame | null>(null);
  const [frameStatus, setFrameStatus] = useState<"idle" | "loading" | "error">("idle");
  const [frameError, setFrameError] = useState("");
  const [frameVersion, setFrameVersion] = useState(0);
  const [landmarks, setLandmarks] = useState<LandmarkPoint[]>([]);
  const frameRequest = useRef(0);
  const busy =
    status === "authorizing" || status === "creating" || status === "success";

  const handleFolderSelect = (id: string, url: string) => {
    // Invalidate a frame already in flight for the previous folder.
    frameRequest.current += 1;
    setFolder({ id, url });
    setFrame(null);
    setLandmarks([]);
    setFrameStatus("idle");
    setFrameError("");
    setStatus("idle");
    setMessage("");
  };

  const handleFrame = async () => {
    if (!folder || !clientId) {
      setFrameStatus("error");
      setFrameError("Primero seleccioná una carpeta de Drive");
      return;
    }

    const requestId = frameRequest.current + 1;
    frameRequest.current = requestId;
    const folderId = folder.id;
    const hadFrame = frame !== null;
    setFrameStatus("loading");
    setFrameError("");
    try {
      const token = await getDriveToken(clientId);
      const res = await fetch("/v2/drive/frame", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ drive_folder_id: folderId }),
        signal: AbortSignal.timeout(DRIVE_FRAME_TIMEOUT_MS),
      });
      const body = await readBody(res);
      if (frameRequest.current !== requestId) return;
      if (!res.ok) {
        throw new Error(errorDetail(body, res.status));
      }
      const data = body as Partial<DriveFrameResponse> | null;
      if (
        !data ||
        typeof data.media_type !== "string" ||
        !data.media_type.startsWith("image/") ||
        typeof data.image_base64 !== "string" ||
        !data.image_base64
      ) {
        throw new Error("El servidor devolvió un frame inválido. Reintentá.");
      }
      const options = Array.isArray(data.landmarks)
        ? data.landmarks.filter(
            (option): option is LandmarkOption =>
              !!option &&
              typeof option.id === "string" &&
              typeof option.label === "string",
          )
        : [];
      if (options.length < 4) {
        throw new Error(
          "El servidor devolvió menos de 4 puntos de calibración.",
        );
      }
      setFrame({
        src: `data:${data.media_type};base64,${data.image_base64}`,
        videoName: typeof data.video_name === "string" ? data.video_name : "",
        options,
        size: { width: 0, height: 0 },
      });
      setLandmarks([]);
      setFrameVersion((version) => version + 1);
      setFrameStatus("idle");
    } catch (err) {
      if (frameRequest.current !== requestId) return;
      setFrameStatus("error");
      setFrameError(
        `${errorMessage(err) || "No pudimos traer un frame del primer video."}${
          hadFrame ? " Seguimos usando el frame anterior." : ""
        }`,
      );
    }
  };

  const handleCreate = async () => {
    if (busy) return;
    if (!folder) {
      setStatus("error");
      setMessage("Primero seleccioná una carpeta de Drive");
      return;
    }
    if (!matchName.trim()) {
      setStatus("error");
      setMessage("Poné un nombre al partido");
      return;
    }
    if (!clientId) {
      setStatus("error");
      setMessage("Falta NEXT_PUBLIC_GOOGLE_CLIENT_ID en el front.");
      return;
    }
    if (calibration === "landmarks") {
      if (frameStatus === "loading") {
        setStatus("error");
        setMessage("Esperá a que termine de traer el frame.");
        return;
      }
      if (!frame) {
        setStatus("error");
        setMessage("Primero traé un frame del primer video y marcá los puntos.");
        return;
      }
      if (landmarks.length < 4) {
        setStatus("error");
        setMessage("Marcá al menos 4 puntos sobre el frame.");
        return;
      }
      if (!frame.size.width || !frame.size.height) {
        setStatus("error");
        setMessage(
          "Esperá a que termine de cargar la imagen del frame o traé otro.",
        );
        return;
      }
    }

    setStatus("authorizing");
    setMessage("Renovando el permiso de Google Drive…");

    // El token se emite acá, no cuando se eligió la carpeta: si el operador
    // tardó en completar el formulario, el token de la selección ya es viejo.
    let token: string;
    try {
      token = await getDriveToken(clientId, {
        minRemainingMs: TOKEN_TTL_FOR_SUBMIT_MS,
      });
    } catch (err) {
      setStatus("error");
      setMessage(
        errorMessage(err) ||
          "No pudimos obtener permiso para leer la carpeta de Drive. Reintentá.",
      );
      return;
    }

    setStatus("creating");
    setMessage("Creando partido y disparando procesamiento…");

    try {
      const res = await fetch("/v2/matches/from-drive", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          name: matchName.trim(),
          drive_folder_id: folder.id,
          drive_folder_url: folder.url,
          trim_start: trimStart.trim() || "0",
          trim_end_in_last: trimEndInLast.trim() || undefined,
          calibration,
          ...(calibration === "landmarks" && frame
            ? {
                landmarks: landmarks.map((point) => ({
                  id: point.id,
                  img_px: point.img_px,
                })),
                frame_size: [frame.size.width, frame.size.height],
              }
            : {}),
        }),
      });

      const body = await readBody(res);

      if (!res.ok) {
        throw new Error(errorDetail(body, res.status));
      }

      const data = body as Partial<CreateMatchResponse> | null;
      if (!data || typeof data.match_id !== "string" || !data.match_id) {
        throw new Error("El servidor no devolvió el id del partido.");
      }

      setMatchId(data.match_id);
      setStatus("success");
      setMessage(`Partido creado: ${data.match_id}. Procesamiento iniciado en Kaggle.`);
    } catch (err) {
      setStatus("error");
      setMessage(errorMessage(err) || "Error desconocido");
    }
  };

  if (!clientId || !apiKey || !appId) {
    return (
      <div className="mx-auto flex w-full max-w-2xl flex-col items-center gap-3 px-4 py-16 text-center">
        <span className="bg-warning/15 text-warning flex size-14 items-center justify-center rounded-2xl ring-1 ring-warning/30">
          <AlertCircle className="size-6" />
        </span>
        <h2 className="font-display text-3xl uppercase">
          Faltan credenciales de Google
        </h2>
        <p className="text-muted-foreground">
          Configurá <code>NEXT_PUBLIC_GOOGLE_CLIENT_ID</code>,{" "}
          <code>NEXT_PUBLIC_GOOGLE_API_KEY</code> y{" "}
          <code>NEXT_PUBLIC_GOOGLE_APP_ID</code> en <code>.env.local</code> y
          reiniciá el servidor.
        </p>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "mx-auto w-full min-w-0 p-6 space-y-6",
        calibration === "landmarks" ? "max-w-5xl" : "max-w-2xl",
      )}
    >
      <div>
        <p className="text-primary text-[0.68rem] font-semibold tracking-[0.28em] uppercase">
          Nuevo procesamiento
        </p>
        <h1 className="font-display mt-1 text-4xl uppercase sm:text-5xl">
          Cargar partido desde Drive
        </h1>
        <p className="text-muted-foreground mt-2">
          Seleccioná la carpeta con los videos, poné un nombre y dispará el
          procesamiento en la nube.
        </p>
      </div>

      <Card className="bg-card/75 backdrop-blur-sm">
        <CardHeader>
          <CardTitle>1. Carpeta de videos en Drive</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <DriveFolderPicker
            onFolderSelected={handleFolderSelect}
            clientId={clientId}
            developerKey={apiKey}
            appId={appId}
            disabled={busy}
          />
          {folder && (
            <div className="border-success/30 bg-success/10 space-y-2 rounded-xl border p-3">
              <div className="text-success flex items-center gap-2">
                <CheckCircle className="size-5" />
                <span className="font-medium">Carpeta seleccionada</span>
              </div>
              <p className="text-success/80 text-sm break-all">{folder.url}</p>
              <p className="text-success/70 text-xs">ID: {folder.id}</p>
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="bg-card/75 backdrop-blur-sm">
        <CardHeader>
          <CardTitle>2. Nombre del partido</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Input
            placeholder="ej: vs River 2025-06-15"
            value={matchName}
            onChange={(e) => setMatchName(e.target.value)}
            disabled={busy}
            className="max-w-md"
          />
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className="block text-sm font-medium mb-1">
                Inicio del partido (en el primer video)
              </label>
              <Input
                placeholder="00:03:30"
                value={trimStart}
                onChange={(e) => setTrimStart(e.target.value)}
                disabled={busy}
                className="max-w-xs"
              />
              <p className="text-xs text-muted-foreground mt-1">
                Segundos o HH:MM:SS desde el arranque de la primera grabación.
              </p>
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">
                Final del partido (en el último video)
              </label>
              <Input
                placeholder="00:14:45"
                value={trimEndInLast}
                onChange={(e) => setTrimEndInLast(e.target.value)}
                disabled={busy}
                className="max-w-xs"
              />
              <p className="text-xs text-muted-foreground mt-1">
                Segundos o HH:MM:SS desde el arranque de la última grabación.
                Vacío = hasta el final.
              </p>
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">
              Calibración de la cancha
            </label>
            <select
              value={calibration}
              onChange={(e) => setCalibration(e.target.value as "auto" | "fixed" | "landmarks")}
              disabled={busy}
              className="border-input bg-card h-9 w-full max-w-xs rounded-full border px-3 text-sm"
            >
              <option value="auto">
                Automática (SIFT + líneas pintadas)
              </option>
              <option value="fixed">
                Fija (homografía de 2025-06-10)
              </option>
              <option value="landmarks">
                Manual (marcar puntos en un frame)
              </option>
            </select>
            <p className="text-xs text-muted-foreground mt-1">
              Cada fecha cambia el encuadre. <code>auto</code> registra la imagen
              contra la referencia validada (SIFT en estructura estática) y pasa el
              gate de líneas pintadas. <code>fixed</code> solo sirve si la cámara
              está exactamente en la misma posición.
            </p>

            {calibration === "landmarks" && (
              <div className="border-border/70 bg-background/30 mt-4 space-y-3 rounded-xl border p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-medium">
                      1. Traé un frame del primer video
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Usamos el thumbnail que genera Drive. Después marcá las
                      esquinas y puntos que se vean.
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleFrame}
                    disabled={!folder || frameStatus === "loading" || busy}
                  >
                    {frameStatus === "loading" && (
                      <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
                    )}
                    {frame ? "Traer otro frame" : "Traer frame"}
                  </Button>
                </div>

                {frameError && (
                  <Alert variant="destructive">
                    <AlertDescription className="flex items-start gap-2">
                      <AlertCircle className="mt-0.5 h-4 w-4" />
                      <span>{frameError}</span>
                    </AlertDescription>
                  </Alert>
                )}

                {frame && (
                  <>
                    <p className="text-xs text-muted-foreground">
                      2. Marcá al menos 4 puntos. Frame de{" "}
                      <code>{frame.videoName}</code>.
                    </p>
                    <LandmarkEditor
                      key={frameVersion}
                      src={frame.src}
                      options={frame.options}
                      value={landmarks}
                      onChange={setLandmarks}
                      onSizeChange={(size) =>
                        setFrame((current) =>
                          current ? { ...current, size } : current,
                        )
                      }
                      onLoadError={() => {
                        setFrameStatus("error");
                        setFrameError(
                          "El navegador no pudo mostrar el frame. Traé otro frame o usá calibración automática.",
                        );
                      }}
                      disabled={busy}
                    />
                  </>
                )}
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      <Button
        onClick={handleCreate}
        disabled={
          busy ||
          !folder ||
          !matchName.trim() ||
          (calibration === "landmarks" && frameStatus === "loading")
        }
        className="w-full rounded-full shadow-[0_0_28px_-10px_var(--primary)]"
        size="lg"
      >
        {busy ? (
          <>
            <Loader2 className="mr-2 size-4 animate-spin" />
            {status === "authorizing" ? "Autorizando Drive…" : "Creando y procesando…"}
          </>
        ) : (
          "Crear partido y procesar en Kaggle"
        )}
      </Button>

      {(status === "success" || status === "error") && (
        <Alert
          variant={status === "success" ? "default" : "destructive"}
          className={
            status === "success"
              ? "border-success/30 bg-success/10 text-success mt-4"
              : "mt-4"
          }
        >
          <AlertDescription
            className={cn(
              "flex items-start gap-2",
              status === "success" && "text-success/90",
            )}
          >
            {status === "success" ? (
              <CheckCircle className="text-success mt-0.5 size-5" />
            ) : (
              <AlertCircle className="text-destructive mt-0.5 size-5" />
            )}
            <div>{message}</div>
          </AlertDescription>
        </Alert>
      )}

      {matchId && status === "success" && (
        <div className="border-chart-2/30 bg-chart-2/10 space-y-2 rounded-xl border p-4">
          <p className="font-medium">
            Partido creado: <code>{matchId}</code>
          </p>
          <p className="text-muted-foreground text-sm">
            El procesamiento corre en Kaggle. Los assets (heatmaps, roster,
            cancha) aparecerán automáticamente en la página del partido cuando
            terminen.
          </p>
          <a
            href={`/partidos/${matchId}`}
            className="text-primary text-sm font-medium underline underline-offset-4"
          >
            Ver partido →
          </a>
        </div>
      )}
    </div>
  );
}