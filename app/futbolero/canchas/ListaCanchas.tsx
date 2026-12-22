"use client";

import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { CanchaCard } from "@/components/shared/CanchaCard";
import { EmptyState } from "@/components/shared/EmptyState";
import { Avatar } from "@/components/shared/Avatar";
import { ChipFiltro } from "@/components/shared/ChipFiltro";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { AmenidadKey } from "@/lib/amenidades";
import { ETIQUETA_FRANJA, type Franja } from "@/lib/franjas";
import { PROVINCIAS } from "@/lib/localidad";
import { formatearDiaCorto, primeraMayuscula } from "@/lib/formato";
import { cantonesDisponibles, filtrarCanchas, type CanchaFiltrable } from "@/lib/filtrosCanchas";

type Cancha = CanchaFiltrable & { fotoUrl: string | null };

const CHIPS: { key: AmenidadKey; label: string }[] = [
  { key: "techada", label: "Techada" },
  { key: "parqueo", label: "Parqueo" },
  { key: "duchas", label: "Duchas" },
  { key: "iluminacion", label: "Iluminación" },
];

// "Mañana" era a la vez el día y la franja horaria: dos chips iguales con
// significados distintos. Los días van con mayúscula ("Hoy", "Mañana") y
// las franjas dicen "En la ...".
const CHIP_FRANJA: Record<Franja, string> = { manana: "En la mañana", tarde: "En la tarde", noche: "En la noche" };

const CLASE_SELECT = "h-10 min-w-0 flex-1 rounded-full border border-border bg-background px-3 text-[15px]";

export function ListaCanchas({
  canchas,
  nombre,
  dias,
  hoyISO,
}: {
  canchas: Cancha[];
  nombre: string;
  /** Próximos días seleccionables en el filtro de disponibilidad. */
  dias: string[];
  hoyISO: string;
}) {
  const [busqueda, setBusqueda] = useState("");
  const [amenidadesActivas, setAmenidadesActivas] = useState<AmenidadKey[]>([]);
  const [provincia, setProvincia] = useState<string | null>(null);
  const [canton, setCanton] = useState<string | null>(null);
  const [fecha, setFecha] = useState<string | null>(null);
  const [franja, setFranja] = useState<Franja | null>(null);
  const [orden, setOrden] = useState<"rating" | "precio">("rating");

  const hayPrecios = canchas.some((c) => c.precioDesde != null);
  const hayLocalidades = canchas.some((c) => c.provincia);
  const cantones = useMemo(() => cantonesDisponibles(canchas, provincia), [canchas, provincia]);

  const filtradas = useMemo(
    () =>
      filtrarCanchas(canchas, { busqueda, amenidades: amenidadesActivas, provincia, canton, fecha, franja, orden }) as Cancha[],
    [canchas, busqueda, amenidadesActivas, provincia, canton, fecha, franja, orden]
  );

  function alternarAmenidad(key: AmenidadKey) {
    setAmenidadesActivas((actual) => (actual.includes(key) ? actual.filter((a) => a !== key) : [...actual, key]));
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3.5 rounded-b-header bg-card px-5 pt-[52px] pb-4 md:rounded-none md:bg-transparent md:pt-6 md:pb-0">
        {/* La pantalla no tenía título: un lector de pantalla no sabía dónde estaba. */}
        <h1 className="sr-only">Buscar canchas</h1>
        <div className="flex items-center justify-between md:hidden">
          <span className="text-[19px] font-bold">Dale Cancha</span>
          <Avatar nombre={nombre} />
        </div>
        <div className="flex h-[50px] items-center gap-2 rounded-full bg-background px-4 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring md:bg-card">
          <Search className="size-[18px] shrink-0 text-neutral-600" />
          <label htmlFor="buscar-canchas" className="sr-only">
            Buscar
          </label>
          <input
            id="buscar-canchas"
            type="search"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscá por cancha o cantón"
            className="h-full w-full bg-transparent text-base outline-none placeholder:text-muted-foreground"
          />
        </div>
        {hayLocalidades && (
          <div className="flex gap-2">
            <label htmlFor="filtro-provincia" className="sr-only">
              Provincia
            </label>
            <select
              id="filtro-provincia"
              value={provincia ?? ""}
              onChange={(e) => {
                setProvincia(e.target.value || null);
                setCanton(null);
              }}
              className={CLASE_SELECT}
            >
              {/* Texto corto: "Todas las provincias" no cabía en el teléfono. */}
              <option value="">Provincia</option>
              {PROVINCIAS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
            <label htmlFor="filtro-canton" className="sr-only">
              Cantón
            </label>
            <select
              id="filtro-canton"
              value={canton ?? ""}
              onChange={(e) => setCanton(e.target.value || null)}
              className={CLASE_SELECT}
              disabled={cantones.length === 0}
            >
              <option value="">Cantón</option>
              {cantones.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <div className="sin-barra flex gap-2 overflow-x-auto px-5 pb-1" role="group" aria-label="Día con horario libre">
          <ChipFiltro activo={fecha === null} onClick={() => setFecha(null)}>
            Cualquier día
          </ChipFiltro>
          {dias.map((d) => (
            <ChipFiltro key={d} activo={fecha === d} onClick={() => setFecha(fecha === d ? null : d)}>
              {primeraMayuscula(formatearDiaCorto(d, hoyISO))}
            </ChipFiltro>
          ))}
        </div>
        <div className="sin-barra flex gap-2 overflow-x-auto px-5 pb-1" role="group" aria-label="Franja y características">
          {(Object.keys(ETIQUETA_FRANJA) as Franja[]).map((f) => (
            <ChipFiltro key={f} activo={franja === f} onClick={() => setFranja(franja === f ? null : f)}>
              {CHIP_FRANJA[f]}
            </ChipFiltro>
          ))}
          {CHIPS.map((a) => (
            <ChipFiltro key={a.key} activo={amenidadesActivas.includes(a.key)} onClick={() => alternarAmenidad(a.key)}>
              {a.label}
            </ChipFiltro>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-between px-5">
        <span className="text-[15px] text-neutral-800">
          {filtradas.length} {filtradas.length === 1 ? "cancha" : "canchas"}
        </span>
        <Select value={orden} onValueChange={(v) => setOrden(v as "rating" | "precio")}>
          <SelectTrigger
            aria-label={`Ordenar: ${orden === "precio" ? "menor precio" : "mejor calificadas"}`}
            className="h-auto gap-1 border-none bg-transparent p-0 text-[16px] font-bold text-terracota-700 hover:bg-transparent">
            <SelectValue>{(v: string) => (v === "precio" ? "Menor precio" : "Mejor calificadas")}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="rating">Mejor calificadas</SelectItem>
            {hayPrecios && <SelectItem value="precio">Menor precio</SelectItem>}
          </SelectContent>
        </Select>
      </div>

      {filtradas.length === 0 ? (
        <div className="px-5">
          <EmptyState
            icono={Search}
            titulo={canchas.length === 0 ? "Todavía no hay canchas publicadas" : "Ninguna cancha coincide"}
            descripcion={canchas.length === 0 ? "Volvé más tarde." : "Probá quitando algún filtro."}
          />
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3.5 px-5 md:grid-cols-3 lg:grid-cols-4">
          {filtradas.map((cancha) => (
            <CanchaCard
              key={cancha.id}
              id={cancha.id}
              nombre={cancha.nombre}
              descripcion={cancha.canton ? `${cancha.canton}${cancha.descripcion ? ` · ${cancha.descripcion}` : ""}` : cancha.descripcion}
              ratingPromedio={cancha.ratingPromedio}
              fotoUrl={cancha.fotoUrl}
              precioDesde={cancha.precioDesde}
            />
          ))}
        </div>
      )}
    </div>
  );
}
