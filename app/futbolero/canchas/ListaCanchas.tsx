"use client";

import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Search, SlidersHorizontal, Star } from "lucide-react";
import Link from "@/components/shared/Enlace";
import { ChipFiltro } from "@/components/shared/ChipFiltro";
import { EmptyState } from "@/components/shared/EmptyState";
import { FotoCancha } from "@/components/shared/FotoCancha";
import { HojaInferior } from "@/components/shared/HojaInferior";
import { HojaApartar, type HoraElegida } from "@/components/futbolero/HojaApartar";
import { HorasLibres } from "@/components/futbolero/HorasLibres";
import { TiraDias } from "@/components/futbolero/TiraDias";
import { Button } from "@/components/ui/button";
import {
  AMENIDADES_FILTRO,
  canchasConHoras,
  contarFiltros,
  duranUnaHora,
  leerBusqueda,
  lugaresConCancha,
  precioUnico,
  type Busqueda,
  type HoraLibre,
} from "@/lib/buscar";
import type { CanchaFiltrable } from "@/lib/filtrosCanchas";
import { formatearColones, formatearPuntaje } from "@/lib/formato";
import type { Franja } from "@/lib/franjas";

type Cancha = CanchaFiltrable & { fotoUrl: string | null; horas: HoraLibre[] };

// Los días dicen "Hoy", "Mié"… y los momentos "En la ...": "Mañana" no puede
// ser a la vez un día y una parte del día.
const MOMENTOS: { franja: Franja; texto: string }[] = [
  { franja: "manana", texto: "En la mañana" },
  { franja: "tarde", texto: "En la tarde" },
  { franja: "noche", texto: "En la noche" },
];

const HORAS_POR_TARJETA = 6;
const CAMPO = "h-[50px] w-full min-w-0 rounded-full border border-input bg-background px-4 text-base font-normal";

export function ListaCanchas({
  canchas,
  dias,
  diaInicial,
  hoyISO,
}: {
  canchas: Cancha[];
  dias: string[];
  /** El primer día con alguna hora libre. */
  diaInicial: string;
  hoyISO: string;
}) {
  const params = useSearchParams();
  const texto = params.toString();
  const b = useMemo(() => leerBusqueda(new URLSearchParams(texto), dias, diaInicial), [texto, dias, diaInicial]);
  const [filtrosAbiertos, setFiltrosAbiertos] = useState(false);
  const [elegida, setElegida] = useState<HoraElegida | null>(null);

  const visibles = useMemo(() => canchasConHoras(canchas, b), [canchas, b]);
  const conHoras = visibles.filter((c) => c.libres.length > 0).length;
  const filtros = contarFiltros(b);
  // La búsqueda entera viaja a la cancha, para que la flecha la traiga de vuelta.
  const alEntrar = new URLSearchParams(texto);
  alEntrar.set("dia", b.dia);

  // replaceState y no el router: los datos ya están acá y no hay nada que
  // pedirle al servidor. Al volver de una cancha, la búsqueda sigue igual.
  function cambiar(cambios: Record<string, string | null>) {
    const nuevos = new URLSearchParams(window.location.search);
    for (const [clave, valor] of Object.entries(cambios)) {
      if (valor) nuevos.set(clave, valor);
      else nuevos.delete(clave);
    }
    const q = nuevos.toString();
    window.history.replaceState(null, "", q ? `?${q}` : window.location.pathname);
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 rounded-b-header bg-card px-5 pt-[52px] pb-5 md:rounded-none md:bg-transparent md:pt-6 md:pb-0">
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-[25px] font-bold">¿Cuándo jugás?</h1>
          <Button variant="outline" size="sm" onClick={() => setFiltrosAbiertos(true)}>
            <SlidersHorizontal aria-hidden="true" />
            Filtros{filtros > 0 && ` (${filtros})`}
          </Button>
        </div>
        <TiraDias dias={dias} dia={b.dia} hoy={hoyISO} onElegir={(d) => cambiar({ dia: d })} />
        <div role="group" aria-label="Momento del día" className="grid grid-cols-3 gap-2 md:flex">
          {MOMENTOS.map(({ franja, texto }) => (
            <ChipFiltro
              key={franja}
              activo={b.franja === franja}
              onClick={() => cambiar({ franja: b.franja === franja ? null : franja })}
              className="min-w-0 justify-center px-1 text-[15px] whitespace-nowrap max-[359px]:text-[13px] md:px-4"
            >
              {texto}
            </ChipFiltro>
          ))}
        </div>
      </div>

      <p aria-live="polite" className={conHoras === 0 ? "sr-only" : "px-5 text-[15px] text-neutral-800"}>
        {conHoras === 0 ? "No hay horas libres" : `${conHoras} ${conHoras === 1 ? "cancha" : "canchas"} con horas libres`}
      </p>

      <div className="px-5">
        {visibles.length === 0 ? (
          <EmptyState
            icono={Search}
            titulo={canchas.length === 0 ? "Todavía no hay canchas publicadas" : b.nombre.trim() ? "Ninguna cancha coincide" : "No hay horas libres"}
            descripcion={canchas.length === 0 ? "Volvé más tarde." : filtros > 0 || b.franja ? "Probá con otro día o quitá algún filtro." : "Probá con otro día."}
          />
        ) : (
          <ul className="flex flex-col gap-3.5">
            {visibles.map((c) => (
              <li key={c.id}>
                <TarjetaCancha
                  cancha={c}
                  libres={c.libres}
                  href={`/futbolero/canchas/${c.id}?${alEntrar}`}
                  onElegir={(hora) => setElegida({ hora, cancha: c })}
                />
              </li>
            ))}
          </ul>
        )}
      </div>

      <HojaInferior titulo="Filtros" abierta={filtrosAbiertos} onCerrar={() => setFiltrosAbiertos(false)}>
        <Filtros b={b} canchas={canchas} cambiar={cambiar} onCerrar={() => setFiltrosAbiertos(false)} />
      </HojaInferior>
      <HojaApartar elegida={elegida} onCerrar={() => setElegida(null)} />
    </div>
  );
}

function TarjetaCancha({
  cancha,
  libres,
  href,
  onElegir,
}: {
  cancha: Cancha;
  libres: HoraLibre[];
  href: string;
  onElegir: (hora: HoraLibre) => void;
}) {
  const precio = precioUnico(libres);
  const lugar = [cancha.canton, cancha.provincia].filter(Boolean).join(", ");
  const quedan = libres.length - HORAS_POR_TARJETA;
  return (
    <article className="flex flex-col gap-3 rounded-card bg-card px-4 py-4 md:flex-row md:items-center md:gap-6">
      <Link href={href} aria-label={`Ver ${cancha.nombre}`} className="flex min-w-0 items-center gap-3 rounded-slot md:w-[300px] md:shrink-0">
        <FotoCancha url={cancha.fotoUrl} alt="" className="size-14 shrink-0 rounded-thumb" />
        <span className="min-w-0 flex-1">
          <span className="block text-[17px] font-bold wrap-anywhere">{cancha.nombre}</span>
          <span className="flex flex-wrap items-center gap-x-1.5 text-[14px] text-neutral-800">
            {cancha.ratingPromedio > 0 && (
              <span className="inline-flex items-center gap-1">
                <Star className="size-3 fill-brand stroke-brand" aria-hidden="true" />
                {formatearPuntaje(cancha.ratingPromedio)}
              </span>
            )}
            {lugar && <span>{lugar}</span>}
          </span>
        </span>
        <span className="shrink-0 px-1 text-[15px] font-semibold text-terracota-700">Ver</span>
      </Link>
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        {libres.length === 0 ? (
          <p className="text-[15px] text-neutral-800">Sin horas libres este día.</p>
        ) : (
          <>
            <HorasLibres horas={libres.slice(0, HORAS_POR_TARJETA)} onElegir={onElegir} />
            <div className="flex min-h-6 items-center justify-between gap-3 text-[15px]">
              {precio !== null && (
                <span>
                  <strong>{formatearColones(precio)}</strong>
                  {duranUnaHora(libres) && " la hora"}
                </span>
              )}
              {quedan > 0 && (
                <Link href={href} className="ml-auto inline-flex min-h-11 items-center px-1 font-semibold text-terracota-700">
                  {quedan === 1 ? "Ver 1 hora más" : `Ver ${quedan} horas más`}
                </Link>
              )}
            </div>
          </>
        )}
      </div>
    </article>
  );
}

function Filtros({
  b,
  canchas,
  cambiar,
  onCerrar,
}: {
  b: Busqueda;
  canchas: Cancha[];
  cambiar: (cambios: Record<string, string | null>) => void;
  onCerrar: () => void;
}) {
  const lugares = lugaresConCancha(canchas);
  const lugar = [b.provincia, b.canton].filter(Boolean).join("|");
  // El texto se guarda acá mientras se escribe: la dirección no puede ser la
  // única fuente de un campo de texto sin perder letras al escribir rápido.
  const [nombre, setNombre] = useState(b.nombre);
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        onCerrar();
      }}
    >
      <label className="flex flex-col gap-1.5 text-[15px] font-semibold">
        Nombre de la cancha
        <input
          type="search"
          value={nombre}
          maxLength={80}
          onChange={(e) => {
            setNombre(e.target.value);
            cambiar({ nombre: e.target.value.trim() });
          }}
          className={CAMPO}
        />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className="flex min-w-0 flex-col gap-1.5 text-[15px] font-semibold">
          ¿Dónde?
          <select value={lugar} onChange={(e) => cambiar({ lugar: e.target.value })} className={CAMPO}>
            <option value="">Todo el país</option>
            {lugares.map(({ provincia, cantones }) => (
              <optgroup key={provincia} label={provincia}>
                <option value={provincia}>Todo {provincia}</option>
                {cantones.map((c) => (
                  <option key={c} value={`${provincia}|${c}`}>
                    {c}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>
        <label className="flex min-w-0 flex-col gap-1.5 text-[15px] font-semibold">
          Primero
          <select value={b.orden} onChange={(e) => cambiar({ orden: e.target.value === "precio" ? "precio" : null })} className={CAMPO}>
            <option value="rating">Mejor nota</option>
            <option value="precio">Menor precio</option>
          </select>
        </label>
      </div>
      <div role="group" aria-label="Que tenga" className="flex flex-col gap-2">
        <span className="text-[15px] font-semibold">Que tenga</span>
        <div className="flex flex-wrap gap-2">
          {AMENIDADES_FILTRO.map((a) => {
            const activa = b.amenidades.includes(a.key);
            const nuevas = activa ? b.amenidades.filter((k) => k !== a.key) : [...b.amenidades, a.key];
            return (
              <ChipFiltro key={a.key} activo={activa} onClick={() => cambiar({ con: nuevas.join(",") })}>
                {a.label}
              </ChipFiltro>
            );
          })}
        </div>
      </div>
      <Button type="submit" size="lg" className="w-full">
        Ver canchas
      </Button>
      {contarFiltros(b) > 0 && (
        <Button
          type="button"
          variant="ghost"
          className="w-full"
          onClick={() => {
            setNombre("");
            cambiar({ nombre: null, lugar: null, con: null, orden: null });
          }}
        >
          Quitar filtros
        </Button>
      )}
    </form>
  );
}
