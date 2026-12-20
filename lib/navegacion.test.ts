import { describe, expect, test } from "vitest";
import { entradaActiva } from "./navegacion";

const SIDEBAR = ["/admin", "/admin/validaciones", "/admin/reservas", "/admin/horarios", "/admin/canchas", "/admin/clientes"];
const BARRA = ["/admin", "/admin/validaciones", "/admin/horarios", "/admin/mas"];

describe("entradaActiva", () => {
  test("los horarios de una cancha marcan Horarios, no Canchas", () => {
    expect(entradaActiva(SIDEBAR, "/admin/canchas/abc/slots/nueva", "/admin")).toBe("/admin/horarios");
  });
  test("la ficha de una cancha marca Canchas", () => {
    expect(entradaActiva(SIDEBAR, "/admin/canchas/abc", "/admin")).toBe("/admin/canchas");
  });
  test("el panel solo con la ruta exacta", () => {
    expect(entradaActiva(SIDEBAR, "/admin", "/admin")).toBe("/admin");
    expect(entradaActiva(SIDEBAR, "/admin/clientes/x", "/admin")).toBe("/admin/clientes");
  });
  test("en el teléfono, una subpágina sin pestaña marca Más", () => {
    expect(entradaActiva(BARRA, "/admin/clientes/x", "/admin", "/admin/mas")).toBe("/admin/mas");
    expect(entradaActiva(BARRA, "/admin/validaciones", "/admin", "/admin/mas")).toBe("/admin/validaciones");
  });
});
