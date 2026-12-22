"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { HojaApartar, type HoraElegida } from "@/components/futbolero/HojaApartar";
import { HorasLibres } from "@/components/futbolero/HorasLibres";
import { TiraDias } from "@/components/futbolero/TiraDias";
import { duranUnaHora, precioUnico, type HoraLibre } from "@/lib/buscar";
import { formatearColones, formatearFechaLarga } from "@/lib/formato";

/** Las horas libres de una cancha, un día a la vez. El día llega de Buscar (?dia=). */
export function HorasDeCancha({
  cancha,
  horas,
  dias,
  diaInicial,
  hoyISO,
}: {
  cancha: { nombre: string; fotoUrl: string | null };
  horas: HoraLibre[];
  dias: string[];
  diaInicial: string;
  hoyISO: string;
}) {
  const params = useSearchParams();
  const pedido = params.get("dia");
  const dia = pedido && dias.includes(pedido) ? pedido : diaInicial;
  const [elegida, setElegida] = useState<HoraElegida | null>(null);

  const delDia = horas.filter((h) => h.fecha === dia);
  const precio = precioUnico(delDia);
  const otroDia = delDia.length === 0 ? dias.find((d) => horas.some((h) => h.fecha === d)) : undefined;
  function irA(d: string) {
    const nuevos = new URLSearchParams(params);
    nuevos.set("dia", d);
    window.history.replaceState(null, "", `?${nuevos}`);
  }

  return (
    <div className="flex flex-col gap-3.5">
      <TiraDias dias={dias} dia={dia} hoy={hoyISO} onElegir={irA} />
      <div aria-live="polite" className="flex flex-col gap-3">
        {delDia.length === 0 ? (
          <div className="flex flex-col items-center gap-1 py-4 text-center text-[16px] text-neutral-800">
            <p>{otroDia ? "No hay horas libres este día." : "No hay horas libres esta semana."}</p>
            {otroDia && (
              <button type="button" onClick={() => irA(otroDia)} className="min-h-11 px-3 font-semibold text-terracota-700">
                Ver el {formatearFechaLarga(otroDia)}
              </button>
            )}
          </div>
        ) : (
          <>
            <p className="text-[15px] text-neutral-800">
              Tocá una hora para apartarla.{" "}
              {precio !== null && (
                <strong className="whitespace-nowrap text-foreground">
                  {formatearColones(precio)}
                  {duranUnaHora(delDia) ? " la hora." : "."}
                </strong>
              )}
            </p>
            <HorasLibres horas={delDia} onElegir={(hora) => setElegida({ hora, cancha })} />
          </>
        )}
      </div>
      <HojaApartar elegida={elegida} onCerrar={() => setElegida(null)} />
    </div>
  );
}
