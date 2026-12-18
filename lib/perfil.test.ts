import { describe, expect, test } from "vitest";
import { validarPerfil } from "./perfil";

describe("validarPerfil", () => {
  test("nombre recortado y teléfono normalizado a 8 dígitos", () => {
    expect(validarPerfil({ nombre: "  Ana Mora ", telefono: "+506 8888-1234" })).toEqual({
      perfil: { nombre: "Ana Mora", telefono: "88881234" },
    });
  });
  test("teléfono vacío se guarda como null", () => {
    expect(validarPerfil({ nombre: "Ana", telefono: "  " })).toEqual({ perfil: { nombre: "Ana", telefono: null } });
  });
  test("acepta 506 sin + y sin separadores", () => {
    expect(validarPerfil({ nombre: "Ana", telefono: "50622223333" })).toEqual({
      perfil: { nombre: "Ana", telefono: "22223333" },
    });
  });
  test("nombre vacío o muy largo -> error", () => {
    expect(validarPerfil({ nombre: "   ", telefono: "" })).toEqual({ error: "Ingresá tu nombre." });
    expect(validarPerfil({ nombre: "a".repeat(81), telefono: "" })).toEqual({
      error: "El nombre puede tener hasta 80 caracteres.",
    });
  });
  test("teléfono que no es de 8 dígitos -> error", () => {
    expect(validarPerfil({ nombre: "Ana", telefono: "1234" })).toEqual({
      error: "El teléfono debe tener 8 dígitos (ej. 8888 1234).",
    });
    expect(validarPerfil({ nombre: "Ana", telefono: "8888-12a4" })).toEqual({
      error: "El teléfono debe tener 8 dígitos (ej. 8888 1234).",
    });
  });
});
