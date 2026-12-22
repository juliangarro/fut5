"use client";

import { etiquetaDia } from "@/lib/admin/horas";
import { formatearFechaLarga, primeraMayuscula } from "@/lib/formato";
import { cn } from "@/lib/utils";

/** Los próximos 7 días, todos a la vista (sin deslizar) también en 320 px. */
export function TiraDias({ dias, dia, hoy, onElegir }: { dias: string[]; dia: string; hoy: string; onElegir: (dia: string) => void }) {
  return (
    <div role="group" aria-label="Día" className="grid grid-cols-7 gap-1 md:max-w-[560px] md:gap-2">
      {dias.map((d) => {
        const e = etiquetaDia(d, hoy);
        return (
          <button
            key={d}
            type="button"
            aria-pressed={d === dia}
            aria-label={`${d === hoy ? "Hoy, " : ""}${primeraMayuscula(formatearFechaLarga(d))}`}
            onClick={() => onElegir(d)}
            className={cn(
              "flex h-[58px] min-w-0 flex-col items-center justify-center rounded-slot border transition-colors",
              d === dia ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background hover:bg-accent"
            )}
          >
            <span className="text-[13px]">{e.dia}</span>
            <span className="text-[18px] font-bold leading-tight">{e.num}</span>
          </button>
        );
      })}
    </div>
  );
}
