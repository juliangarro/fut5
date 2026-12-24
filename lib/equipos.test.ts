import { describe, expect, test } from "vitest";
import { esUuid, enlaceWhatsApp, faltan, textoInvitacion, validarEquipo } from "./equipos";

function fd(c: Record<string, string>) {
  const f = new FormData();
  for (const [k, v] of Object.entries(c)) f.set(k, v);
  return f;
}

describe("equipos", () => {
  test("valida nombre", () => expect(validarEquipo(fd({ nombre: "x" }))).toEqual({ error: "El nombre debe tener entre 2 y 50 caracteres." }));
  test("descripción vacía queda en null", () => expect(validarEquipo(fd({ nombre: " Los Pibes ", descripcion: " " }))).toEqual({ nombre: "Los Pibes", descripcion: null }));
  test("faltan nunca es negativo", () => {
    expect(faltan(10, 7)).toBe(3);
    expect(faltan(10, 12)).toBe(0);
  });
  test("enlace de WhatsApp con el texto codificado", () =>
    expect(enlaceWhatsApp(textoInvitacion("Los Pibes & Cía", "https://app/x"))).toBe(
      "https://wa.me/?text=%C2%A1Unite%20a%20Los%20Pibes%20%26%20C%C3%ADa%20en%20Dale%20Cancha!%20https%3A%2F%2Fapp%2Fx"
    ));
});

describe("resumenAsistencia", () => {
  test("antes del partido cuenta cuántos faltan", async () => {
    const { resumenAsistencia } = await import("./equipos");
    expect(resumenAsistencia(10, 1, false)).toBe("Van 1 de 10 · faltan 9");
    expect(resumenAsistencia(10, 10, false)).toBe("Van 10 de 10 · ¡completos!");
  });
  test("ya jugado no dice que faltan jugadores", async () => {
    const { resumenAsistencia } = await import("./equipos");
    expect(resumenAsistencia(10, 0, true)).toBe("Confirmaron 0 de 10");
  });
});

test("esUuid no deja pasar una ruta armada a mano", () => {
  expect(esUuid("5ea90000-0000-4000-8000-0000000000e1")).toBe(true);
  for (const malo of ["", "../admin", "//otro.sitio", "5ea90000-0000-4000-8000-0000000000e1/x", undefined, ["a"]]) expect(esUuid(malo)).toBe(false);
});
