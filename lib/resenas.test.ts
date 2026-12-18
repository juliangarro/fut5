import { describe, expect, test } from "vitest";
import { horarioTerminado, validarResena } from "./resenas";

describe("horarioTerminado", () => {
  // 20:00 CR = 02:00 UTC del día siguiente: el caso que rompía current_date.
  const ahora = new Date("2026-12-19T02:00:00Z");
  test("partido de las 19-20 de hoy (CR) ya terminó a las 20:00", () => expect(horarioTerminado("2026-12-18", "20:00:00", new Date("2026-12-19T02:00:01Z"))).toBe(true));
  test("partido de las 21-22 de hoy (CR) todavía no", () => expect(horarioTerminado("2026-12-18", "22:00:00", ahora)).toBe(false));
  test("acepta HH:MM", () => expect(horarioTerminado("2026-12-17", "10:00", ahora)).toBe(true));
});

describe("validarResena", () => {
  function fd(c: Record<string, string>) {
    const f = new FormData();
    for (const [k, v] of Object.entries(c)) f.set(k, v);
    return f;
  }
  test("ok sin comentario", () => expect(validarResena(fd({ puntaje: "4", comentario: "  " }))).toEqual({ puntaje: 4, comentario: null }));
  test("sin estrellas", () => expect(validarResena(fd({ puntaje: "0" }))).toEqual({ error: "Elegí de 1 a 5 estrellas." }));
  test("comentario largo", () => expect("error" in validarResena(fd({ puntaje: "5", comentario: "x".repeat(501) }))).toBe(true));
});
