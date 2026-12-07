"use client";

import { useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { cn } from "cn";

export interface LandmarkOption {
  id: string;
  label: string;
}

export interface LandmarkPoint {
  id: string;
  img_px: [number, number];
}

interface LandmarkEditorProps {
  /** Frame to click (a data URL from the Drive thumbnail). */
  src: string;
  options: LandmarkOption[];
  value: LandmarkPoint[];
  onChange: (points: LandmarkPoint[]) => void;
  onSizeChange?: (size: { width: number; height: number }) => void;
  /** The image could not be decoded (broken base64, blocked data URL, ...). */
  onLoadError?: () => void;
  disabled?: boolean;
}

function round(value: number): number {
  return Math.round(value * 10) / 10;
}

/** Keep a click inside the image: the backend rejects x == width. */
function clamp(value: number, limit: number): number {
  return Math.min(Math.max(round(value), 0), Math.max(limit - 1, 0));
}

/**
 * Click landmarks on a frame.
 *
 * The image fills the width with its natural aspect ratio, so its rendered
 * box matches the frame. The click is converted back to the image's native
 * pixels, which is what `calibrate_match.py` expects. A marker is just a
 * position; the selected label decides which pixel id the next click
 * receives.
 */
export function LandmarkEditor({
  src,
  options,
  value,
  onChange,
  onSizeChange,
  onLoadError,
  disabled = false,
}: LandmarkEditorProps) {
  const imageRef = useRef<HTMLImageElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [activeId, setActiveId] = useState(options[0]?.id ?? "");

  const placed = new Map(value.map((point) => [point.id, point]));
  const optionIndex = new Map(options.map((option, index) => [option.id, index]));
  const nextId = options.find(
    (option) => option.id !== activeId && !placed.has(option.id),
  )?.id;

  function handleLoad() {
    const image = imageRef.current;
    if (!image) return;
    const next = {
      width: image.naturalWidth,
      height: image.naturalHeight,
    };
    setSize(next);
    onSizeChange?.(next);
  }

  function handleClick(event: React.MouseEvent<HTMLDivElement>) {
    if (disabled || !activeId || !size.width || !size.height) return;
    const image = imageRef.current;
    if (!image) return;
    const rect = image.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const x = (event.clientX - rect.left) * (size.width / rect.width);
    const y = (event.clientY - rect.top) * (size.height / rect.height);
    if (x < 0 || y < 0 || x >= size.width || y >= size.height) return;

    const next = value.filter((point) => point.id !== activeId);
    next.push({
      id: activeId,
      img_px: [clamp(x, size.width), clamp(y, size.height)],
    });
    next.sort(
      (a, b) => (optionIndex.get(a.id) ?? 0) - (optionIndex.get(b.id) ?? 0),
    );
    onChange(next);

    if (nextId) setActiveId(nextId);
    else setActiveId("");
  }

  function remove(id: string) {
    onChange(value.filter((point) => point.id !== id));
    setActiveId(id);
  }

  function clear() {
    onChange([]);
    setActiveId(options[0]?.id ?? "");
  }

  return (
    <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_18rem]">
      <div className="space-y-2">
        <div
          className={cn(
            "relative overflow-hidden rounded-lg border bg-black",
            disabled ? "cursor-not-allowed opacity-70" : "cursor-crosshair",
          )}
          onClick={handleClick}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            ref={imageRef}
            src={src}
            alt="Frame del primer video para calibrar la cancha"
            className="block h-auto w-full select-none"
            draggable={false}
            onLoad={handleLoad}
            onError={onLoadError}
          />
          {size.width > 0 &&
            value.map((point) => {
              const label = options.find((option) => option.id === point.id)?.label;
              const number = (optionIndex.get(point.id) ?? 0) + 1;
              return (
                <span
                  key={point.id}
                  title={label}
                  className="pointer-events-none absolute flex size-5 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white bg-emerald-500 text-[10px] font-bold text-white shadow-md"
                  style={{
                    left: `${(point.img_px[0] / size.width) * 100}%`,
                    top: `${(point.img_px[1] / size.height) * 100}%`,
                  }}
                >
                  {number}
                </span>
              );
            })}
        </div>
        <p className="text-xs text-muted-foreground">
          Elegí un punto de la lista y hacé clic sobre la imagen. Podés marcar
          solo los que se vean bien; el mínimo son 4. El número del marcador
          corresponde al de la lista.
        </p>
        {options.length < 4 && (
          <p className="text-xs text-red-600 dark:text-red-400">
            El servidor no devolvió suficientes puntos para calibrar.
          </p>
        )}
        {!activeId && options.length >= 4 && value.length < options.length && (
          <p className="text-xs text-muted-foreground">
            Elegí otro punto de la lista para seguir marcando.
          </p>
        )}
      </div>

      <div className="flex min-h-0 flex-col gap-2">
        <div className="max-h-72 divide-y overflow-auto rounded-lg border">
          {options.map((option, index) => {
            const isPlaced = placed.has(option.id);
            const isActive = option.id === activeId;
            return (
              <div
                key={option.id}
                className={cn(
                  "flex items-center gap-2 px-2 py-1.5",
                  isActive && "bg-emerald-50 dark:bg-emerald-950/40",
                )}
              >
                <button
                  type="button"
                  onClick={() => setActiveId(option.id)}
                  disabled={disabled}
                  className="flex min-w-0 flex-1 items-center gap-2 text-left text-xs"
                >
                  <span
                    className={cn(
                      "flex size-5 shrink-0 items-center justify-center rounded-full border text-[10px] font-semibold",
                      isPlaced
                        ? "border-emerald-600 bg-emerald-500 text-white"
                        : "border-muted-foreground/40 text-muted-foreground",
                    )}
                  >
                    {index + 1}
                  </span>
                  <span className="truncate">{option.label}</span>
                </button>
                {isPlaced && (
                  <Button
                    type="button"
                    size="xs"
                    variant="ghost"
                    onClick={() => remove(option.id)}
                    disabled={disabled}
                  >
                    Quitar
                  </Button>
                )}
              </div>
            );
          })}
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs text-muted-foreground">
            {value.length} punto{value.length === 1 ? "" : "s"}
          </span>
          <Button
            type="button"
            size="xs"
            variant="outline"
            onClick={clear}
            disabled={disabled || value.length === 0}
          >
            Limpiar
          </Button>
        </div>
      </div>
    </div>
  );
}
