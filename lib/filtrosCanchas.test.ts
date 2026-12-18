import { describe, expect, test } from "vitest";
import { cantonesDisponibles, filtrarCanchas, type CanchaFiltrable, type Filtros } from "./filtrosCanchas";

const base: Filtros = { busqueda: "", amenidades: [], provincia: null, canton: null, fecha: null, franja: null, orden: "rating" };

function cancha(p: Partial<CanchaFiltrable>): CanchaFiltrable {
  return { id: "x", nombre: "X", descripcion: null, ratingPromedio: 0, amenidades: [], precioDesde: null, provincia: null, canton: null, disponibles: [], ...p };
}

const canchas = [
  cancha({ id: "a", nombre: "La Bombonera", provincia: "Heredia", canton: "Santo Domingo", ratingPromedio: 4, amenidades: ["techada"], disponibles: [{ fecha: "2026-12-20", hora_inicio: "19:00:00" }] }),
  cancha({ id: "b", nombre: "El Fortín", provincia: "Heredia", canton: "Barva", ratingPromedio: 5, disponibles: [{ fecha: "2026-12-21", hora_inicio: "09:00:00" }] }),
  cancha({ id: "c", nombre: "Sin datos", ratingPromedio: 3 }),
];

const ids = (f: Partial<Filtros>) => filtrarCanchas(canchas, { ...base, ...f }).map((c) => c.id);

describe("filtrarCanchas", () => {
  test("sin filtros ordena por rating", () => expect(ids({})).toEqual(["b", "a", "c"]));
  test("provincia deja afuera las canchas sin localidad", () => expect(ids({ provincia: "Heredia" })).toEqual(["b", "a"]));
  test("cantón ignora tildes y mayúsculas", () => expect(ids({ canton: "santo domingo" })).toEqual(["a"]));
  test("la búsqueda también mira el cantón", () => expect(ids({ busqueda: "barva" })).toEqual(["b"]));
  test("día con horario disponible", () => expect(ids({ fecha: "2026-12-20" })).toEqual(["a"]));
  test("franja con horario disponible", () => expect(ids({ franja: "manana" })).toEqual(["b"]));
  test("día y franja tienen que coincidir en el mismo horario", () => expect(ids({ fecha: "2026-12-20", franja: "manana" })).toEqual([]));
  test("características", () => expect(ids({ amenidades: ["techada"] })).toEqual(["a"]));
});

describe("cantonesDisponibles", () => {
  test("ordena y filtra por provincia", () => {
    expect(cantonesDisponibles(canchas, null)).toEqual(["Barva", "Santo Domingo"]);
    expect(cantonesDisponibles(canchas, "Cartago")).toEqual([]);
  });
});
