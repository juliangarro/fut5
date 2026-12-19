import { describe, expect, test } from "vitest";
import { primerDiaConLugar } from "./primerDiaConLugar";

const dias = ["2026-12-18", "2026-12-19", "2026-12-20"];

describe("primerDiaConLugar", () => {
  test("si hoy no queda nada, abre en el siguiente día con lugar", () => {
    expect(primerDiaConLugar(dias, [{ fecha: "2026-12-19", estado: "disponible" }])).toBe("2026-12-19");
  });

  test("ignora días donde todo está ocupado", () => {
    expect(
      primerDiaConLugar(dias, [
        { fecha: "2026-12-18", estado: "reservado" },
        { fecha: "2026-12-20", estado: "disponible" },
      ])
    ).toBe("2026-12-20");
  });

  test("sin horarios libres, queda en hoy", () => {
    expect(primerDiaConLugar(dias, [])).toBe("2026-12-18");
  });
});
