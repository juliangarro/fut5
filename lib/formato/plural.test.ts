import { describe, expect, test } from "vitest";
import { contar } from "./plural";

describe("contar", () => {
  test("singular con 1, plural con 0 y con varios", () => {
    expect(contar(1, "pendiente")).toBe("1 pendiente");
    expect(contar(0, "pendiente")).toBe("0 pendientes");
    expect(contar(3, "calificación", "calificaciones")).toBe("3 calificaciones");
  });
});
