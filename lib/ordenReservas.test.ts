import { describe, expect, test } from "vitest";
import { separarPorPartido } from "./ordenReservas";

const r = (id: string, fecha: string, horaInicio: string, activa: boolean) => ({ id, fecha, horaInicio, activa });

describe("separarPorPartido", () => {
  test("las activas van del partido más cercano al más lejano", () => {
    const { activas } = separarPorPartido([
      r("lejos", "2026-12-30", "18:00:00", true),
      r("cerca-tarde", "2026-12-22", "20:00:00", true),
      r("cerca-temprano", "2026-12-22", "08:00:00", true),
    ]);
    expect(activas.map((x) => x.id)).toEqual(["cerca-temprano", "cerca-tarde", "lejos"]);
  });

  test("las pasadas van del partido más reciente al más viejo, aunque se hayan creado en otro orden", () => {
    // En staging salía 'mié 23, dom 20, hoy 21, sáb 19': ordenadas por cuándo se creó la reserva.
    const { pasadas } = separarPorPartido([
      r("23", "2026-12-23", "21:00:00", false),
      r("20", "2026-12-20", "20:00:00", false),
      r("21", "2026-12-21", "18:00:00", false),
      r("19", "2026-12-19", "08:00:00", false),
    ]);
    expect(pasadas.map((x) => x.id)).toEqual(["23", "21", "20", "19"]);
  });
});
