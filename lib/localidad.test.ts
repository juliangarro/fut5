import { describe, expect, test } from "vitest";
import { leerLocalidad } from "./localidad";

function fd(c: Record<string, string>) {
  const f = new FormData();
  for (const [k, v] of Object.entries(c)) f.set(k, v);
  return f;
}

describe("leerLocalidad", () => {
  test("ambos vacíos es válido", () => expect(leerLocalidad(fd({}))).toEqual({ provincia: null, canton: null }));
  test("normaliza espacios del cantón", () =>
    expect(leerLocalidad(fd({ provincia: "Heredia", canton: "  Santo   Domingo " }))).toEqual({ provincia: "Heredia", canton: "Santo Domingo" }));
  test("cantón sin provincia", () => expect(leerLocalidad(fd({ canton: "Barva" }))).toEqual({ error: "Elegí la provincia del cantón." }));
  test("provincia inventada", () => expect(leerLocalidad(fd({ provincia: "Narnia" }))).toEqual({ error: "Provincia inválida." }));
});
