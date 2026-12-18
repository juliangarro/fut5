import { describe, expect, test } from "vitest";
import { accionesDeSlot } from "./accionesSlot";

describe("accionesDeSlot", () => {
  test("disponible: se puede bloquear o eliminar", () => {
    expect(accionesDeSlot("disponible")).toEqual({ bloquear: true, desbloquear: false, eliminar: true });
  });
  test("bloqueado: se puede desbloquear o eliminar", () => {
    expect(accionesDeSlot("bloqueado")).toEqual({ bloquear: false, desbloquear: true, eliminar: true });
  });
  test("retenido o reservado: ninguna acción (hay una reserva activa)", () => {
    const nada = { bloquear: false, desbloquear: false, eliminar: false };
    expect(accionesDeSlot("retenido")).toEqual(nada);
    expect(accionesDeSlot("reservado")).toEqual(nada);
  });
});
