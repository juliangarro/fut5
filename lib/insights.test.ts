import { describe, expect, test } from "vitest";
import { apartadaSinPagar, rangoPeriodo, variacionPorcentual, horaMasLlena } from "./insights";

describe("rangoPeriodo", () => {
  test("período de 7 días sin cruzar mes", () => {
    expect(rangoPeriodo(7, new Date("2026-09-18T15:30:00Z"))).toEqual({
      desde: "2026-09-12",
      hasta: "2026-09-18",
      anteriorDesde: "2026-09-05",
      anteriorHasta: "2026-09-11",
    });
  });

  test("período de 7 días que cruza un cambio de mes", () => {
    expect(rangoPeriodo(7, new Date("2026-09-03T00:00:00Z"))).toEqual({
      desde: "2026-08-28",
      hasta: "2026-09-03",
      anteriorDesde: "2026-08-21",
      anteriorHasta: "2026-08-27",
    });
  });

  test("período de 30 días que cruza un cambio de año", () => {
    expect(rangoPeriodo(30, new Date("2026-01-15T00:00:00Z"))).toEqual({
      desde: "2025-12-17",
      hasta: "2026-01-15",
      anteriorDesde: "2025-11-17",
      anteriorHasta: "2025-12-16",
    });
  });

  test("ignora la hora del día — usa solo la fecha civil", () => {
    const alMediodia = rangoPeriodo(7, new Date("2026-09-18T12:00:00Z"));
    const casiMedianoche = rangoPeriodo(7, new Date("2026-09-18T23:59:00Z"));
    expect(alMediodia).toEqual(casiMedianoche);
  });
});

describe("variacionPorcentual", () => {
  test("compara contra el período anterior", () => {
    expect(variacionPorcentual(150, 100)).toBe(50);
    expect(variacionPorcentual(50, 100)).toBe(-50);
  });

  test("sin ingresos en el período anterior no hay porcentaje que mostrar", () => {
    // De ₡0 a ₡115.000 no es "+100%": no hay base para comparar.
    expect(variacionPorcentual(115000, 0)).toBeUndefined();
    expect(variacionPorcentual(0, 0)).toBeUndefined();
  });
});

describe("horaMasLlena", () => {
  const p = (dia: number, hora: number, cantidad: number) => ({ dia, hora, cantidad });
  test("la que tiene más reservas", () => expect(horaMasLlena([p(5, 20, 4), p(1, 18, 2)])).toEqual({ dia: 5, hora: 20 }));
  test("con empate, con una sola reserva o sin datos no inventa una", () => {
    expect(horaMasLlena([p(5, 20, 4), p(1, 18, 4)])).toBeNull();
    expect(horaMasLlena([p(5, 20, 1)])).toBeNull();
    expect(horaMasLlena([])).toBeNull();
  });
});

describe("apartadaSinPagar", () => {
  test("solo las de la app que se soltaron antes de pagar", () => {
    expect(apartadaSinPagar({ origen: "app", estado: "expirada" })).toBe(true);
    expect(apartadaSinPagar({ origen: "app", estado: "cancelada" })).toBe(true);
    expect(apartadaSinPagar({ origen: "app", estado: "rechazada" })).toBe(false);
    expect(apartadaSinPagar({ origen: "app", estado: "confirmada" })).toBe(false);
    expect(apartadaSinPagar({ origen: "manual", estado: "cancelada" })).toBe(false);
  });
});
