import type { AmenidadKey } from "@/lib/amenidades";
import { franjaDeHora, type Franja } from "@/lib/franjas";

export type CanchaFiltrable = {
  id: string;
  nombre: string;
  descripcion: string | null;
  ratingPromedio: number;
  amenidades: AmenidadKey[];
  precioDesde: number | null;
  provincia: string | null;
  canton: string | null;
  /** Horarios disponibles de los próximos días: fecha YYYY-MM-DD + hora HH:MM:SS. */
  disponibles: { fecha: string; hora_inicio: string }[];
};

export type Filtros = {
  busqueda: string;
  amenidades: AmenidadKey[];
  provincia: string | null;
  canton: string | null;
  fecha: string | null;
  franja: Franja | null;
  orden: "rating" | "precio";
};

export function sinTildes(texto: string) {
  return texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

/** Cantones presentes en las canchas, opcionalmente solo de una provincia. Ordenados y sin repetir. */
export function cantonesDisponibles(canchas: CanchaFiltrable[], provincia: string | null): string[] {
  const set = new Set<string>();
  for (const c of canchas) {
    if (c.canton && (!provincia || c.provincia === provincia)) set.add(c.canton);
  }
  return [...set].sort((a, b) => a.localeCompare(b, "es"));
}

export function filtrarCanchas(canchas: CanchaFiltrable[], f: Filtros): CanchaFiltrable[] {
  const q = sinTildes(f.busqueda.trim());
  const resultado = canchas.filter((c) => {
    if (q && !sinTildes(c.nombre).includes(q) && !sinTildes(c.descripcion ?? "").includes(q) && !sinTildes(c.canton ?? "").includes(q)) {
      return false;
    }
    if (!f.amenidades.every((a) => c.amenidades.includes(a))) return false;
    if (f.provincia && c.provincia !== f.provincia) return false;
    if (f.canton && sinTildes(c.canton ?? "") !== sinTildes(f.canton)) return false;
    if (f.fecha || f.franja) {
      const hay = c.disponibles.some(
        (s) => (!f.fecha || s.fecha === f.fecha) && (!f.franja || franjaDeHora(s.hora_inicio) === f.franja)
      );
      if (!hay) return false;
    }
    return true;
  });

  return [...resultado].sort((a, b) => {
    if (f.orden === "precio") {
      if (a.precioDesde == null) return 1;
      if (b.precioDesde == null) return -1;
      return a.precioDesde - b.precioDesde;
    }
    return b.ratingPromedio - a.ratingPromedio;
  });
}
