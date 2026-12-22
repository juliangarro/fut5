import { describe, expect, test } from "vitest";
import { componerAviso } from "./avisosReserva";

const d = { reservaId: "r1", cancha: "Norte", cuando: "Mañana 18:00 – 19:00", motivo: "Monto incompleto" };

describe("componerAviso", () => {
  test("comprobante subido va a la cola del dueño, abierta en esa reserva", () => expect(componerAviso("comprobante_subido", d).url).toBe("/admin/validaciones?reserva=r1"));
  test("confirmada lleva al detalle de la reserva", () =>
    expect(componerAviso("confirmada", d)).toMatchObject({ titulo: "¡Reserva confirmada!", url: "/futbolero/reservas/r1" }));
  test("rechazada incluye el motivo", () => expect(componerAviso("rechazada", d).cuerpo).toContain("Monto incompleto"));
  test("rechazada sin motivo no deja texto colgando", () => expect(componerAviso("rechazada", { ...d, motivo: null }).cuerpo).toBe("Norte, Mañana 18:00 – 19:00."));
});

describe("cuandoDelAviso", () => {
  test("usa la fecha absoluta, nunca 'hoy' ni 'mañana'", async () => {
    const { cuandoDelAviso } = await import("./avisosReserva");
    expect(cuandoDelAviso("2026-12-19", "08:00:00", "09:00:00")).toMatch(/^sábado 19 de diciembre, 8:00–9:00\sa\.m\.$/);
  });
});

describe("comprobante subido (decisión 20 dic: no vence)", () => {
  test("el aviso al dueño no habla de vencimiento", async () => {
    const { componerAviso, cuandoDelAviso } = await import("./avisosReserva");
    const aviso = componerAviso("comprobante_subido", { reservaId: "r", cancha: "El Sol", cuando: cuandoDelAviso("2026-12-21", "18:00:00", "19:00:00"), motivo: null });
    expect(aviso.cuerpo).not.toMatch(/venc/);
    expect(aviso.cuerpo).toBe("El Sol, lunes 21 de diciembre, 6:00–7:00\u00a0p.m. Revisalo para confirmar la reserva.");
  });
});
