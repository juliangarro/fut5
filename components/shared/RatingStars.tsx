"use client";

import { Star } from "lucide-react";
import { cn } from "@/lib/utils";
import { contar } from "@/lib/plural";

export function RatingStars({
  puntaje,
  tamaño = "sm",
  onChange,
}: {
  puntaje: number;
  tamaño?: "sm" | "lg";
  onChange?: (puntaje: number) => void;
}) {
  const tamañoIcono = tamaño === "lg" ? "size-9" : "size-4";
  const icono = (valor: number) => (
    <Star
      aria-hidden
      className={cn(tamañoIcono, valor <= puntaje ? "fill-brand text-brand" : "fill-none text-border")}
    />
  );

  // Solo lectura: una imagen con su texto ("4 de 5 estrellas"), no cinco
  // botones deshabilitados sin nombre que un lector de pantalla lee como
  // "botón, botón, botón…".
  if (!onChange) {
    return (
      <span role="img" aria-label={`${puntaje} de 5 estrellas`} className="flex items-center gap-0.5">
        {[1, 2, 3, 4, 5].map((valor) => (
          <span key={valor}>{icono(valor)}</span>
        ))}
      </span>
    );
  }

  return (
    <div className="flex items-center gap-0.5" role="radiogroup" aria-label="Calificación">
      {[1, 2, 3, 4, 5].map((valor) => (
        <button
          key={valor}
          type="button"
          role="radio"
          aria-checked={valor === puntaje}
          onClick={() => onChange(valor)}
          aria-label={contar(valor, "estrella", "estrellas")}
          className="-m-2 flex min-h-11 min-w-11 items-center justify-center rounded-lg hover:bg-muted"
        >
          {icono(valor)}
        </button>
      ))}
    </div>
  );
}
