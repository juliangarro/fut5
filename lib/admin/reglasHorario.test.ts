import { describe, expect, test } from "vitest";
import { describirDias, validarRegla } from "./reglasHorario";

function fd(c: Record<string, string | string[]>) {
  const f = new FormData();
  for (const [k, v] of Object.entries(c)) for (const x of [v].flat()) f.append(k, x);
  return f;
}

const ok = { dias: ["1", "3", "3"], hora_inicio: "18:00", hora_fin: "22:00", duracion: "60", precio: "25000" };

describe("validarRegla", () => {
  test("ok, sin días repetidos", () =>
    expect(validarRegla(fd(ok))).toEqual({ datos: { dias_semana: [1, 3], hora_inicio: "18:00", hora_fin: "22:00", duracion_bloque_minutos: 60, precio: 25000 } }));
  test("sin días", () => expect(validarRegla(fd({ ...ok, dias: [] }))).toEqual({ error: "Elegí al menos un día." }));
  test("fin antes del inicio", () => expect("error" in validarRegla(fd({ ...ok, hora_fin: "17:00" }))).toBe(true));
  test("franja más corta que un horario", () => expect(validarRegla(fd({ ...ok, hora_fin: "18:30" }))).toEqual({ error: "La franja es más corta que un horario." }));
});

describe("describirDias", () => {
  test("lunes primero", () => expect(describirDias([0, 1, 5])).toBe("Lun, Vie, Dom"));
  test("todos", () => expect(describirDias([0, 1, 2, 3, 4, 5, 6])).toBe("Todos los días"));
});
