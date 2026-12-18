import { describe, expect, test } from "vitest";
import { validarNegocio } from "./perfilNegocio";

function fd(c: Record<string, string>) {
  const f = new FormData();
  for (const [k, v] of Object.entries(c)) f.set(k, v);
  return f;
}

describe("validarNegocio", () => {
  test("limpia y acepta opcionales vacíos", () =>
    expect(validarNegocio(fd({ nombre_negocio: " El Sol ", telefono_contacto: "8888-7777", cedula: "3-101-123456" }))).toEqual({
      datos: { nombre_negocio: "El Sol", telefono_contacto: "88887777", email_contacto: null, cedula: "3101123456" },
    }));
  test("correo inválido", () => expect(validarNegocio(fd({ nombre_negocio: "El Sol", email_contacto: "sol" }))).toEqual({ error: "Correo de contacto inválido." }));
  test("nombre corto", () => expect("error" in validarNegocio(fd({ nombre_negocio: "x" }))).toBe(true));
});
