import { describe, expect, test } from "vitest";
import { ALIAS_FUTBOLERO, entradaActiva, rutaParaPestaña } from "./navegacion";

const SIDEBAR = ["/admin", "/admin/validaciones", "/admin/agenda", "/admin/canchas", "/admin/mas"];
const BARRA = ["/admin", "/admin/validaciones", "/admin/agenda", "/admin/mas"];

describe("entradaActiva", () => {
  test("la lista de reservas marca Agenda", () => {
    expect(entradaActiva(SIDEBAR, "/admin/reservas", "/admin", "/admin/mas")).toBe("/admin/agenda");
    expect(entradaActiva(BARRA, "/admin/reservas", "/admin", "/admin/mas")).toBe("/admin/agenda");
  });
  test("la ficha de una cancha marca Canchas", () => {
    expect(entradaActiva(SIDEBAR, "/admin/canchas/abc", "/admin")).toBe("/admin/canchas");
  });
  test("el panel solo con la ruta exacta", () => {
    expect(entradaActiva(SIDEBAR, "/admin", "/admin")).toBe("/admin");
    expect(entradaActiva(SIDEBAR, "/admin/clientes/x", "/admin", "/admin/mas")).toBe("/admin/mas");
  });
  test("en el teléfono, una subpágina sin pestaña marca Más", () => {
    expect(entradaActiva(BARRA, "/admin/canchas/abc", "/admin", "/admin/mas")).toBe("/admin/mas");
    expect(entradaActiva(BARRA, "/admin/clientes/x", "/admin", "/admin/mas")).toBe("/admin/mas");
    expect(entradaActiva(BARRA, "/admin/validaciones", "/admin", "/admin/mas")).toBe("/admin/validaciones");
  });
});

describe("pestaña del jugador en la barra de arriba", () => {
  const LINKS = ["/futbolero/canchas", "/futbolero/reservas", "/futbolero/avisos", "/futbolero/perfil"];
  const activa = (p: string) => entradaActiva(LINKS, rutaParaPestaña(p, ALIAS_FUTBOLERO), "/futbolero");
  test("el detalle de una reserva marca Mis reservas", () => {
    expect(activa("/futbolero/reservas/abc")).toBe("/futbolero/reservas");
  });
  test("una cancha y su reserva marcan Buscar", () => {
    expect(activa("/futbolero/canchas/abc/reservar/x")).toBe("/futbolero/canchas");
  });
  test("amigos, equipos y jugadores viven dentro de Perfil", () => {
    expect(activa("/futbolero/amigos")).toBe("/futbolero/perfil");
    expect(activa("/futbolero/equipos/abc")).toBe("/futbolero/perfil");
    expect(activa("/futbolero/jugadores/abc")).toBe("/futbolero/perfil");
  });
  test("una ruta que solo empieza igual no se confunde", () => {
    expect(activa("/futbolero/amigosx")).toBeNull();
  });
});
