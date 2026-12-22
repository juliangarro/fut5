"use client";

import { precioUnico, type HoraLibre } from "@/lib/buscar";
import { formatearColones, formatearHora } from "@/lib/formato";

/** Botones de hora. Tocar una abre "¿Apartamos esta hora?"; todavía no aparta nada. */
export function HorasLibres({ horas, onElegir }: { horas: HoraLibre[]; onElegir: (hora: HoraLibre) => void }) {
  const mismoPrecio = precioUnico(horas) !== null;
  return (
    <ul className="grid grid-cols-3 gap-2 md:grid-cols-[repeat(auto-fill,minmax(112px,1fr))]">
      {horas.map((h) => (
        <li key={h.id}>
          <button
            type="button"
            onClick={() => onElegir(h)}
            className="flex min-h-12 w-full flex-col items-center justify-center rounded-slot border border-border bg-background px-1 py-1.5 transition-colors hover:border-brand hover:bg-accent"
          >
            <span className="text-[15px] font-bold whitespace-nowrap max-[359px]:text-[13px]">{formatearHora(h.hora_inicio)}</span>
            {!mismoPrecio && <span className="text-[13px] text-neutral-800">{formatearColones(h.precio)}</span>}
          </button>
        </li>
      ))}
    </ul>
  );
}
