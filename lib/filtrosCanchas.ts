import type { AmenidadKey } from "@/lib/amenidades";

export type CanchaFiltrable = {
  id: string;
  nombre: string;
  descripcion: string | null;
  ratingPromedio: number;
  amenidades: AmenidadKey[];
  precioDesde: number | null;
  provincia: string | null;
  canton: string | null;
};

export type Filtros = {
  busqueda: string;
  amenidades: AmenidadKey[];
  provincia: string | null;
  canton: string | null;
  orden: "rating" | "precio";
};

export function sinTildes(texto: string) {
  return texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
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
