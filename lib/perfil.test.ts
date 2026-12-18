import { describe, expect, test } from "vitest";
import { validarPerfil } from "./perfil";

function fd(c: Record<string, string>) {
  const f = new FormData();
  for (const [k, v] of Object.entries(c)) f.set(k, v);
  return f;
}

describe("validarPerfil", () => {
  test("limpia teléfono y acepta campos opcionales vacíos", () => {
    expect(validarPerfil(fd({ nombre: " Ana ", telefono: "8888-1234" }))).toEqual({
      datos: { nombre: "Ana", telefono: "88881234", posicion: null, visibilidad_perfil: "amigos", avisos_por_correo: false },
    });
  });
  test("acepta +506", () => {
    const r = validarPerfil(fd({ nombre: "Ana", telefono: "+506 8888 1234", posicion: "portero", visibilidad_perfil: "publico", avisos_por_correo: "on" }));
    expect(r).toEqual({ datos: { nombre: "Ana", telefono: "+50688881234", posicion: "portero", visibilidad_perfil: "publico", avisos_por_correo: true } });
  });
  test.each([
    [{ nombre: "A" }, /nombre/],
    [{ nombre: "Ana", telefono: "123" }, /teléfono/],
    [{ nombre: "Ana", posicion: "arquero" }, /Posición/],
    [{ nombre: "Ana", visibilidad_perfil: "todos" }, /Privacidad/],
  ])("rechaza %o", (campos, msg) => {
    const r = validarPerfil(fd(campos as Record<string, string>));
    expect("error" in r && r.error).toMatch(msg);
  });
});
