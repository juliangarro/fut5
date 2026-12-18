import { describe, expect, test } from "vitest";
import { puedeCalificar, validarPuntaje } from "./calificaciones";

describe("puedeCalificar", () => {
  test("reserva confirmada de un día anterior -> sí", () => {
    expect(puedeCalificar({ estado: "confirmada", fecha: "2026-12-17" }, "2026-12-18")).toBe(true);
  });
  test("confirmada pero es hoy o a futuro -> todavía no (se califica después de jugar)", () => {
    expect(puedeCalificar({ estado: "confirmada", fecha: "2026-12-18" }, "2026-12-18")).toBe(false);
    expect(puedeCalificar({ estado: "confirmada", fecha: "2026-12-20" }, "2026-12-18")).toBe(false);
  });
  test("cualquier otro estado -> no", () => {
    for (const estado of ["creada", "pendiente_validacion", "rechazada", "expirada", "cancelada"] as const) {
      expect(puedeCalificar({ estado, fecha: "2026-12-01" }, "2026-12-18")).toBe(false);
    }
  });
});

describe("validarPuntaje", () => {
  test("enteros de 1 a 5", () => {
    expect(validarPuntaje(1)).toBe(1);
    expect(validarPuntaje("5")).toBe(5);
  });
  test("fuera de rango, decimal o basura -> null", () => {
    for (const v of [0, 6, 3.5, "abc", null, undefined]) expect(validarPuntaje(v)).toBeNull();
  });
});
