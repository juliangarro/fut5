import { describe, expect, test } from "vitest";
import { rutaDe, tipoDeTransicion } from "./transiciones";

describe("tipoDeTransicion", () => {
  test("entrar a una cancha, una reserva o un cliente va hacia adelante", () => {
    expect(tipoDeTransicion("/futbolero/canchas", "/futbolero/canchas/abc")).toBe("nav-adelante");
    expect(tipoDeTransicion("/futbolero/reservas", "/futbolero/reservas/r1")).toBe("nav-adelante");
    expect(tipoDeTransicion("/admin/mas", "/admin/clientes")).toBe("nav-adelante");
    expect(tipoDeTransicion("/admin/clientes", "/admin/clientes/ana%40x.com")).toBe("nav-adelante");
  });

  test("volver al nivel de arriba va hacia atrás", () => {
    expect(tipoDeTransicion("/futbolero/canchas/abc", "/futbolero/canchas")).toBe("nav-atras");
    expect(tipoDeTransicion("/admin/clientes/x", "/admin/clientes")).toBe("nav-atras");
    expect(tipoDeTransicion("/futbolero/equipos/e1", "/futbolero/equipos")).toBe("nav-atras");
  });

  test("tocar una pestaña desde una subpágina también vuelve", () => {
    expect(tipoDeTransicion("/admin/clientes", "/admin/mas")).toBe("nav-atras");
    expect(tipoDeTransicion("/admin/reservas", "/admin")).toBe("nav-atras");
  });

  test("entre pestañas o páginas hermanas es lateral", () => {
    expect(tipoDeTransicion("/futbolero/canchas", "/futbolero/reservas")).toBe("nav-lateral");
    expect(tipoDeTransicion("/admin", "/admin/validaciones")).toBe("nav-lateral");
    expect(tipoDeTransicion("/login", "/register")).toBe("nav-lateral");
  });

  test("de apartar una hora a pagarla se avanza; a Mis reservas se vuelve", () => {
    expect(tipoDeTransicion("/futbolero/canchas", "/futbolero/reservas/r1")).toBe("nav-adelante");
    expect(tipoDeTransicion("/futbolero/reservas/r1", "/futbolero/reservas")).toBe("nav-atras");
  });

  test("sin cambio de pantalla, o hacia otro sitio, no anima", () => {
    expect(tipoDeTransicion("/admin/reservas", "/admin/reservas?rango=semana")).toBeNull();
    expect(tipoDeTransicion("/futbolero/canchas", "/futbolero/canchas/#mapa")).toBeNull();
    expect(tipoDeTransicion("/futbolero/perfil", "https://wa.me/50688880000")).toBeNull();
    expect(tipoDeTransicion("/futbolero/perfil", "mailto:soporte@x.com")).toBeNull();
  });
});

describe("rutaDe", () => {
  test("quita query, hash y la barra final", () => {
    expect(rutaDe("/admin/reservas/?rango=hoy#x")).toBe("/admin/reservas");
    expect(rutaDe("/")).toBe("/");
    expect(rutaDe("//otro.com/x")).toBeNull();
  });
});
