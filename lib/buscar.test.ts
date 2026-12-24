import { describe, expect, test } from "vitest";
import { canchasConHoras, contarFiltros, duranUnaHora, leerBusqueda, lugaresConCancha, precioUnico, type HoraLibre } from "./buscar";

const DIAS = ["2026-12-22", "2026-12-23", "2026-12-26"];
const leer = (q: string) => leerBusqueda(new URLSearchParams(q), DIAS, DIAS[0]);
const hora = (fecha: string, h: number, precio = 18000): HoraLibre => ({
  id: `${fecha}-${h}`,
  fecha,
  hora_inicio: `${String(h).padStart(2, "0")}:00:00`,
  hora_fin: `${String((h + 1) % 24).padStart(2, "0")}:00:00`,
  precio,
});
const cancha = (id: string, nombre: string, horas: HoraLibre[], mas = {}) => ({
  id, nombre, descripcion: null, ratingPromedio: 0, amenidades: [], precioDesde: null, provincia: null, canton: null, horas, ...mas,
});

describe("leerBusqueda", () => {
  test("sin parámetros: el día inicial y nada más", () => {
    expect(leer("")).toEqual({ dia: DIAS[0], franja: null, nombre: "", provincia: null, canton: null, amenidades: [], orden: "rating" });
  });
  test("lee todo lo que se guarda en la dirección", () => {
    expect(leer("dia=2026-12-26&franja=noche&lugar=Heredia|Santo Domingo&con=techada,duchas&orden=precio&nombre=sol")).toEqual({
      dia: "2026-12-26", franja: "noche", nombre: "sol", provincia: "Heredia", canton: "Santo Domingo", amenidades: ["techada", "duchas"], orden: "precio",
    });
  });
  test("ignora valores inventados", () => {
    const b = leer("dia=2020-01-01&franja=madrugada&con=sauna,<script>&orden=x");
    expect([b.dia, b.franja, b.amenidades, b.orden]).toEqual([DIAS[0], null, [], "rating"]);
  });
});

test("contarFiltros no cuenta el día ni el momento", () => {
  expect(contarFiltros(leer("dia=2026-12-26&franja=noche"))).toBe(0);
  expect(contarFiltros(leer("nombre=sol&lugar=Heredia&con=techada,duchas&orden=precio"))).toBe(5);
});

describe("canchasConHoras", () => {
  const canchas = [
    cancha("a", "El Sol Norte", [hora("2026-12-22", 9, 25000), hora("2026-12-26", 9, 25000)], { ratingPromedio: 5 }),
    cancha("b", "El Sol Sur", [hora("2026-12-26", 19), hora("2026-12-26", 20)], { ratingPromedio: 3 }),
    cancha("c", "Sin horas", []),
  ];
  const ver = (q: string) => canchasConHoras(canchas, leer(q)).map((c) => [c.id, c.libres.length]);
  test("solo las que tienen horas ese día", () => expect(ver("")).toEqual([["a", 1]]));
  test("día y momento coinciden en la misma hora", () => expect(ver("dia=2026-12-26&franja=noche")).toEqual([["b", 2]]));
  test("por nombre aparece aunque no tenga horas", () => expect(ver("nombre=sin horas")).toEqual([["c", 0]]));
  test("menor precio, según las horas que se ven", () => expect(ver("dia=2026-12-26&orden=precio")).toEqual([["b", 2], ["a", 1]]));
});

test("lugaresConCancha agrupa los cantones y no repite", () => {
  expect(
    lugaresConCancha([
      { provincia: "San José", canton: "Escazú" },
      { provincia: "Heredia", canton: "Santo Domingo" },
      { provincia: "Heredia", canton: "Barva" },
      { provincia: "Heredia", canton: "Barva" },
      { provincia: null, canton: null },
    ])
  ).toEqual([
    { provincia: "Heredia", cantones: ["Barva", "Santo Domingo"] },
    { provincia: "San José", cantones: ["Escazú"] },
  ]);
});

test("precioUnico y duranUnaHora", () => {
  expect(precioUnico([hora("2026-12-22", 9), hora("2026-12-22", 10)])).toBe(18000);
  expect(precioUnico([hora("2026-12-22", 9), hora("2026-12-22", 10, 20000)])).toBeNull();
  expect(precioUnico([])).toBeNull();
  expect(duranUnaHora([hora("2026-12-22", 23)])).toBe(true);
  expect(duranUnaHora([{ hora_inicio: "18:00:00", hora_fin: "19:30:00" }])).toBe(false);
});
