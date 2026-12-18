import { describe, expect, test } from "vitest";
import { describirDias, diaSemana, generarSlotsDeRegla, validarRegla, type ReglaParaGenerar } from "./reglasHorario";

const regla: ReglaParaGenerar = {
  id: "regla-1",
  cancha_id: "cancha-1",
  dias_semana: [1, 3], // lunes y miércoles
  hora_inicio: "18:00:00",
  hora_fin: "22:00:00",
  duracion_bloque_minutos: 60,
  precio: 15000,
};

describe("diaSemana", () => {
  test("0=domingo .. 6=sábado, sin depender de la zona horaria del server", () => {
    expect(diaSemana("2026-12-20")).toBe(0); // domingo
    expect(diaSemana("2026-12-21")).toBe(1); // lunes
    expect(diaSemana("2026-12-26")).toBe(6); // sábado
  });
});

describe("generarSlotsDeRegla", () => {
  test("genera bloques de la duración pedida solo en los días de la regla", () => {
    // 2026-12-21 lunes .. 2026-12-27 domingo
    const slots = generarSlotsDeRegla(regla, { desde: "2026-12-21", dias: 7 });
    expect(slots.map((s) => `${s.fecha} ${s.hora_inicio}-${s.hora_fin}`)).toEqual([
      "2026-12-21 18:00-19:00",
      "2026-12-21 19:00-20:00",
      "2026-12-21 20:00-21:00",
      "2026-12-21 21:00-22:00",
      "2026-12-23 18:00-19:00",
      "2026-12-23 19:00-20:00",
      "2026-12-23 20:00-21:00",
      "2026-12-23 21:00-22:00",
    ]);
    expect(slots[0]).toEqual({
      cancha_id: "cancha-1",
      fecha: "2026-12-21",
      hora_inicio: "18:00",
      hora_fin: "19:00",
      precio: 15000,
      regla_recurrente_id: "regla-1",
    });
  });

  test("un bloque que no entra completo antes de la hora fin no se genera", () => {
    const slots = generarSlotsDeRegla(
      { ...regla, dias_semana: [1], duracion_bloque_minutos: 90 },
      { desde: "2026-12-21", dias: 1 }
    );
    expect(slots.map((s) => `${s.hora_inicio}-${s.hora_fin}`)).toEqual(["18:00-19:30", "19:30-21:00"]);
  });

  test("hoy: no genera horarios que ya empezaron", () => {
    const slots = generarSlotsDeRegla(regla, { desde: "2026-12-21", dias: 1, ahora: "19:15" });
    expect(slots.map((s) => s.hora_inicio)).toEqual(["20:00", "21:00"]);
  });

  test("'ahora' solo filtra el primer día, no los siguientes", () => {
    const slots = generarSlotsDeRegla(regla, { desde: "2026-12-21", dias: 3, ahora: "23:00" });
    expect(slots.map((s) => s.fecha)).toEqual(Array(4).fill("2026-12-23"));
  });

  test("cruza fin de mes y de año", () => {
    const slots = generarSlotsDeRegla(
      { ...regla, dias_semana: [4], hora_fin: "19:00:00" },
      { desde: "2026-12-30", dias: 3 }
    );
    expect(slots.map((s) => s.fecha)).toEqual(["2026-12-31"]);
    const enero = generarSlotsDeRegla(
      { ...regla, dias_semana: [5], hora_fin: "19:00:00" },
      { desde: "2026-12-31", dias: 2 }
    );
    expect(enero.map((s) => s.fecha)).toEqual(["2027-01-01"]);
  });
});

describe("validarRegla", () => {
  const base = { dias: ["1", "3"], hora_inicio: "18:00", hora_fin: "22:00", duracion: "60", precio: "15000" };

  test("entrada válida -> regla normalizada", () => {
    expect(validarRegla(base)).toEqual({
      regla: {
        dias_semana: [1, 3],
        hora_inicio: "18:00",
        hora_fin: "22:00",
        duracion_bloque_minutos: 60,
        precio: 15000,
      },
    });
  });

  test("sin días -> error", () => {
    expect(validarRegla({ ...base, dias: [] })).toEqual({ error: "Elegí al menos un día de la semana." });
  });

  test("días fuera de rango o repetidos se descartan / ordenan", () => {
    const r = validarRegla({ ...base, dias: ["6", "0", "6", "9", "x"] });
    expect("regla" in r && r.regla.dias_semana).toEqual([0, 6]);
  });

  test("hora fin no posterior -> error", () => {
    expect(validarRegla({ ...base, hora_fin: "18:00" })).toEqual({
      error: "La hora de fin debe ser posterior a la de inicio.",
    });
  });

  test("duración no permitida -> error", () => {
    expect(validarRegla({ ...base, duracion: "45" })).toEqual({ error: "Elegí una duración válida." });
  });

  test("el rango no alcanza para un bloque completo -> error", () => {
    expect(validarRegla({ ...base, hora_fin: "18:30" })).toEqual({
      error: "El rango horario no alcanza para un bloque completo.",
    });
  });

  test("precio inválido -> error", () => {
    expect(validarRegla({ ...base, precio: "0" })).toEqual({ error: "Ingresá un precio válido." });
    expect(validarRegla({ ...base, precio: "abc" })).toEqual({ error: "Ingresá un precio válido." });
  });
});

describe("describirDias", () => {
  test("lista en orden lunes→domingo", () => {
    expect(describirDias([0, 3, 1])).toBe("Lun, Mié, Dom");
  });
  test("atajos para todos los días y lunes a viernes", () => {
    expect(describirDias([0, 1, 2, 3, 4, 5, 6])).toBe("Todos los días");
    expect(describirDias([5, 4, 3, 2, 1])).toBe("Lun a Vie");
  });
});
