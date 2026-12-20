import { describe, expect, test } from "vitest";
import { mensajeReservaCerrada } from "./PaginaAporte";

describe("mensajeReservaCerrada", () => {
  test("cancelada lo dice claro", () => {
    expect(mensajeReservaCerrada("cancelada")).toMatch(/se canceló/);
  });
  test("confirmada dice que ya está pagada", () => {
    expect(mensajeReservaCerrada("confirmada")).toMatch(/ya está pagada/);
  });
});
