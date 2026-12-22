import { describe, expect, test } from "vitest";
import { avisosDelDueno, type AvisoDueno } from "./avisosDueno";

const aviso = (a: Partial<AvisoDueno> = {}): AvisoDueno => ({
  id: "a",
  titulo: "Comprobante por validar",
  cuerpo: "El Sol, viernes 25 de diciembre, 18:00–19:00. El horario queda apartado hasta que lo confirmes o lo rechaces.",
  url: "/admin/validaciones",
  created_at: "2026-12-20T10:00:05Z",
  leida_at: null,
  ...a,
});
const uno = (a: AvisoDueno, p: Parameters<typeof avisosDelDueno>[1]) => avisosDelDueno([a], p)[0];

describe("avisosDelDueno", () => {
  test("con la cola vacía, todo pago está revisado y deja de llevar a la cola", () => {
    expect(uno(aviso(), [])).toMatchObject({
      titulo: "Llegó un pago",
      cuerpo: "El Sol, viernes 25 de diciembre, 18:00–19:00.",
      url: null,
      nota: "Ya revisado",
    });
  });
  test("con la reserva en la dirección, mira esa reserva", () => {
    const a = aviso({ url: "/admin/validaciones?reserva=r1" });
    expect(uno(a, [{ reservaId: "r1", subidoAt: null }])).toMatchObject({ nota: "Por revisar", url: a.url });
    expect(uno(a, [{ reservaId: "r2", subidoAt: "2026-12-01T00:00:00Z" }]).nota).toBe("Ya revisado");
  });
  test("un aviso viejo se compara con el pendiente más antiguo", () => {
    expect(uno(aviso(), [{ reservaId: "x", subidoAt: "2026-12-20T10:00:00Z" }]).nota).toBe("Por revisar");
    expect(uno(aviso(), [{ reservaId: "x", subidoAt: "2026-12-21T10:00:00Z" }]).nota).toBe("Ya revisado");
  });
  test("un aviso guardado con la regla vieja no dice que el pago vence", () => {
    const a = aviso({ cuerpo: "El Sol, mañana 18:00–19:00. Revisalo antes de que venza." });
    expect(uno(a, []).cuerpo).toBe("El Sol, mañana 18:00–19:00.");
  });
  test("los demás avisos quedan igual", () => {
    const otro = aviso({ url: "/admin/resenas", titulo: "Nueva reseña" });
    expect(uno(otro, [])).toEqual(otro);
  });
});
