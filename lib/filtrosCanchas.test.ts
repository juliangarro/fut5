import { describe, expect, test } from "vitest";
import { filtrarCanchas, type CanchaFiltrable, type Filtros } from "./filtrosCanchas";

const base: Filtros = { busqueda: "", amenidades: [], provincia: null, canton: null, orden: "rating" };

function cancha(p: Partial<CanchaFiltrable>): CanchaFiltrable {
  return { id: "x", nombre: "X", descripcion: null, ratingPromedio: 0, amenidades: [], precioDesde: null, provincia: null, canton: null, ...p };
}

const canchas = [
  cancha({ id: "a", nombre: "La Bombonera", provincia: "Heredia", canton: "Santo Domingo", ratingPromedio: 4, amenidades: ["techada"] }),
  cancha({ id: "b", nombre: "El Fortín", provincia: "Heredia", canton: "Barva", ratingPromedio: 5 }),
  cancha({ id: "c", nombre: "Sin datos", ratingPromedio: 3 }),
];

const ids = (f: Partial<Filtros>) => filtrarCanchas(canchas, { ...base, ...f }).map((c) => c.id);

describe("filtrarCanchas", () => {
  test("sin filtros ordena por rating", () => expect(ids({})).toEqual(["b", "a", "c"]));
  test("provincia deja afuera las canchas sin localidad", () => expect(ids({ provincia: "Heredia" })).toEqual(["b", "a"]));
  test("cantón ignora tildes y mayúsculas", () => expect(ids({ canton: "santo domingo" })).toEqual(["a"]));
  test("la búsqueda también mira el cantón", () => expect(ids({ busqueda: "barva" })).toEqual(["b"]));
  test("características", () => expect(ids({ amenidades: ["techada"] })).toEqual(["a"]));
});
