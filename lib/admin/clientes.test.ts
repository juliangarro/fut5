import { describe, expect, test } from "vitest";
import { clientesQueDejaronDeVenir, tasaAusencia, type ClienteResumen } from "./clientes";

const c = (p: Partial<ClienteResumen>): ClienteResumen => ({
  clave: "k",
  futbolero_id: "u",
  nombre: "N",
  telefono: null,
  manual: false,
  confirmadas: 3,
  ausencias: 0,
  monto_total: 0,
  primera_fecha: "2026-09-01",
  ultima_fecha: "2026-12-01",
  ...p,
});

describe("clientesQueDejaronDeVenir", () => {
  const hoy = "2026-12-18";
  test("recurrente sin venir hace más de 14 días", () =>
    expect(clientesQueDejaronDeVenir([c({ clave: "a", ultima_fecha: "2026-12-01" })], hoy).map((x) => x.clave)).toEqual(["a"]));
  test("vino hace poco: no", () => expect(clientesQueDejaronDeVenir([c({ ultima_fecha: "2026-12-10" })], hoy)).toEqual([]));
  test("vino una sola vez: no", () => expect(clientesQueDejaronDeVenir([c({ confirmadas: 1 })], hoy)).toEqual([]));
  test("hace más de 90 días: no", () => expect(clientesQueDejaronDeVenir([c({ ultima_fecha: "2026-08-01" })], hoy)).toEqual([]));
});

describe("tasaAusencia", () => {
  test("redondea", () => expect(tasaAusencia({ confirmadas: 3, ausencias: 1 })).toBe(33));
  test("sin reservas", () => expect(tasaAusencia({ confirmadas: 0, ausencias: 0 })).toBeNull());
});
