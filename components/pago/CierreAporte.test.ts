import { describe, expect, test } from "vitest";
import { mensajeCierre } from "./CierreAporte";

describe("mensajeCierre", () => {
  const base = { reserva: "confirmada", aporte: null, jugado: false };

  test("a quien ya pagó un partido cancelado no le dice que no hace falta pagar", () => {
    const m = mensajeCierre({ ...base, reserva: "cancelada", aporte: "confirmado" });
    expect(m.titulo).toMatch(/se canceló/);
    expect(m.texto).toMatch(/hablalo con quien organiza/);
    expect(mensajeCierre({ ...base, reserva: "cancelada" }).texto).toMatch(/No hace falta pagar/);
  });

  test("un pago rechazado se dice aunque el partido esté confirmado", () => {
    expect(mensajeCierre({ ...base, aporte: "rechazado", motivoRechazo: "No me llegó" }).texto).toMatch(/No me llegó/);
  });

  test("un partido jugado no promete que nos vemos", () => {
    expect(mensajeCierre({ ...base, aporte: "confirmado", jugado: true }).titulo).toMatch(/ya se jugó/);
  });

  test("sin haber pagado, una reserva confirmada dice que ya está pagada", () => {
    expect(mensajeCierre(base).texto).toMatch(/ya está pagada/);
  });
});
