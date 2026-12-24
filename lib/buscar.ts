import type { AmenidadKey } from "@/lib/amenidades";
import { franjaDeHora, type Franja } from "@/lib/franjas";
import { filtrarCanchas, type CanchaFiltrable } from "@/lib/filtrosCanchas";

/** Una hora libre, lista para apartar. */
export type HoraLibre = { id: string; fecha: string; hora_inicio: string; hora_fin: string; precio: number };

export const AMENIDADES_FILTRO: { key: AmenidadKey; label: string }[] = [
  { key: "techada", label: "Techada" },
  { key: "parqueo", label: "Parqueo" },
  { key: "duchas", label: "Duchas" },
  { key: "iluminacion", label: "Iluminación" },
];

export type Busqueda = {
  dia: string;
  franja: Franja | null;
  nombre: string;
  provincia: string | null;
  canton: string | null;
  amenidades: AmenidadKey[];
  orden: "rating" | "precio";
};

const FRANJAS: Franja[] = ["manana", "tarde", "noche"];

/**
 * La búsqueda vive en la dirección (?dia=&franja=...): así se mantiene al
 * entrar a una cancha y volver. Un valor desconocido se ignora.
 */
export function leerBusqueda(params: URLSearchParams, dias: string[], diaInicial: string): Busqueda {
  const dia = params.get("dia");
  const franja = params.get("franja") as Franja | null;
  // "Heredia" o "Heredia|Santo Domingo".
  const [provincia, canton] = (params.get("lugar") ?? "").split("|");
  const pedidas = (params.get("con") ?? "").split(",");
  return {
    dia: dia && dias.includes(dia) ? dia : diaInicial,
    franja: franja && FRANJAS.includes(franja) ? franja : null,
    nombre: params.get("nombre") ?? "",
    provincia: provincia || null,
    canton: canton || null,
    amenidades: AMENIDADES_FILTRO.map((a) => a.key).filter((k) => pedidas.includes(k)),
    orden: params.get("orden") === "precio" ? "precio" : "rating",
  };
}

/** Cuántos filtros de la hoja "Filtros" están puestos (el día y el momento se ven siempre). */
export function contarFiltros(b: Busqueda): number {
  return (b.nombre.trim() ? 1 : 0) + (b.provincia ? 1 : 0) + b.amenidades.length + (b.orden === "precio" ? 1 : 0);
}

/** Provincias y cantones que tienen alguna cancha, para "¿Dónde?". */
export function lugaresConCancha(canchas: { provincia: string | null; canton: string | null }[]) {
  const porProvincia = new Map<string, Set<string>>();
  for (const c of canchas) {
    if (!c.provincia) continue;
    const cantones = porProvincia.get(c.provincia) ?? new Set<string>();
    if (c.canton) cantones.add(c.canton);
    porProvincia.set(c.provincia, cantones);
  }
  const orden = (a: string, b: string) => a.localeCompare(b, "es");
  return [...porProvincia].sort(([a], [b]) => orden(a, b)).map(([provincia, cantones]) => ({ provincia, cantones: [...cantones].sort(orden) }));
}

/**
 * Canchas con horas libres ese día (y en ese momento), cada una con esas
 * horas. Buscando por nombre también salen las que no tienen: quien busca una
 * cancha puntual quiere encontrarla igual.
 */
export function canchasConHoras<T extends CanchaFiltrable & { horas: HoraLibre[] }>(canchas: T[], b: Busqueda): (T & { libres: HoraLibre[] })[] {
  const conLibres = canchas.map((c) => {
    const libres = c.horas.filter((h) => h.fecha === b.dia && (!b.franja || franjaDeHora(h.hora_inicio) === b.franja));
    // El orden por precio es el de lo que se ve, no el de otro día.
    return { ...c, libres, precioDesde: libres.length ? Math.min(...libres.map((h) => h.precio)) : null };
  });
  return (
    filtrarCanchas(conLibres, {
      busqueda: b.nombre,
      amenidades: b.amenidades,
      provincia: b.provincia,
      canton: b.canton,
      orden: b.orden,
    }) as typeof conLibres
  ).filter((c) => c.libres.length > 0 || b.nombre.trim() !== "");
}

/** El precio, si es el mismo para todas las horas. Si cambia, va debajo de cada hora. */
export function precioUnico(horas: HoraLibre[]): number | null {
  return horas.length > 0 && horas.every((h) => h.precio === horas[0].precio) ? horas[0].precio : null;
}

/** true si todas duran 60 minutos: solo ahí el precio es "la hora". */
export function duranUnaHora(horas: { hora_inicio: string; hora_fin: string }[]): boolean {
  const minutos = (h: string) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5));
  return horas.every((h) => (minutos(h.hora_fin) - minutos(h.hora_inicio) + 1440) % 1440 === 60);
}
