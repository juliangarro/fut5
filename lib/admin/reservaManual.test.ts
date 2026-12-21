import { describe, expect, test } from "vitest";
import { avisoReservaCreada, validarReservaManual } from "./reservaManual";

function fd(c: Record<string, string>) {
  const f = new FormData();
  for (const [k, v] of Object.entries(c)) f.set(k, v);
  return f;
}

describe("validarReservaManual", () => {
  test("ok", () =>
    expect(validarReservaManual(fd({ slot_id: "s", cliente_nombre: " Juan ", cliente_telefono: "8888-1111", monto: "15000" }))).toEqual({
      datos: { slotId: "s", clienteNombre: "Juan", clienteTelefono: "88881111", monto: 15000 },
    }));
  test("monto 0 vale (cortesía)", () => expect("datos" in validarReservaManual(fd({ slot_id: "s", cliente_nombre: "Juan", monto: "0" }))).toBe(true));
  test("sin horario", () => expect(validarReservaManual(fd({ cliente_nombre: "Juan", monto: "1" }))).toEqual({ error: "Elegí el horario." }));
  test("sin nombre", () => expect("error" in validarReservaManual(fd({ slot_id: "s", monto: "1" }))).toBe(true));
});

describe("avisoReservaCreada", () => {
  test("dentro de los próximos 14 días: el aviso de siempre", () => {
    expect(avisoReservaCreada("2026-12-25", "2026-12-21")).toBe(
      "Reserva agregada. El horario ya no está disponible en la app."
    );
  });

  test("después de los 14 días: dice la fecha y por qué no aparece en la lista", () => {
    expect(avisoReservaCreada("2027-01-14", "2026-12-21")).toBe(
      "Reserva agregada para el jueves 14 de enero. Queda después de los próximos 14 días, por eso no aparece en esta lista."
    );
  });

  test("un valor que no es fecha muestra el aviso de siempre", () => {
    expect(avisoReservaCreada("1", "2026-12-21")).toBe(
      "Reserva agregada. El horario ya no está disponible en la app."
    );
  });
});
