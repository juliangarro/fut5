import { describe, expect, test } from "vitest";
import { diasDeLaTira, enRangoDeAgenda, esFechaValida, etiquetaDia, HORAS_DEL_DIA, horasVisibles, partidosDeInicio, rutaDeHora, sumarMinutos, textoDuracion, type HoraAgenda } from "./horas";

const hora = (h: Partial<HoraAgenda>): HoraAgenda => ({
  slotId: "s", canchaId: "c1", fecha: "2026-12-25", horaInicio: "18:00:00", horaFin: "19:00:00",
  precio: 25000, estado: "disponible", empezo: false, reserva: null, ...h,
});
const reserva = { id: "r", cliente: "Ana", telefono: null, estado: "confirmada" as const, monto: 1, manual: false, asistencia: null };

describe("días", () => {
  test("la tira va de ayer a 6 días adelante, cruzando el año", () => {
    const d = diasDeLaTira("2026-12-28");
    expect(d[0]).toBe("2026-12-27");
    expect(d.at(-1)).toBe("2027-01-03");
    expect(d).toHaveLength(8);
  });
  test("etiquetas", () => {
    expect(etiquetaDia("2026-12-22", "2026-12-22")).toEqual({ dia: "Hoy", num: "22" });
    expect(etiquetaDia("2026-12-21", "2026-12-22")).toEqual({ dia: "Ayer", num: "21" });
    expect(etiquetaDia("2027-01-06", "2026-12-22")).toEqual({ dia: "Mié", num: "6" });
  });
  test("una fecha inventada en la dirección no pasa", () => {
    for (const f of ["2026-02-30", "hoy", "", null, "2026-1-1", "<b>"]) expect(esFechaValida(f)).toBe(false);
    expect(esFechaValida("2028-02-29")).toBe(true);
    expect(enRangoDeAgenda("0002-12-25", "2026-12-22")).toBe(false);
    expect(enRangoDeAgenda("2027-01-15", "2026-12-22")).toBe(true);
  });
});

describe("horasVisibles", () => {
  test("solo la cancha y el día elegidos, en orden", () => {
    const r = horasVisibles([hora({ slotId: "b", horaInicio: "20:00:00" }), hora({ slotId: "a" }), hora({ canchaId: "c2" }), hora({ fecha: "2026-12-26" })], "c1", "2026-12-25");
    expect(r.map((h) => h.slotId)).toEqual(["a", "b"]);
  });
  test("una hora que ya pasó solo queda si tuvo reserva", () => {
    const r = horasVisibles([hora({ slotId: "libre", empezo: true }), hora({ slotId: "jugada", empezo: true, reserva })], "c1", "2026-12-25");
    expect(r.map((h) => h.slotId)).toEqual(["jugada"]);
  });
});

describe("horas y duraciones", () => {
  test("de 05:00 a 23:30", () => {
    expect(HORAS_DEL_DIA[0]).toBe("05:00");
    expect(HORAS_DEL_DIA.at(-1)).toBe("23:30");
  });
  test("fin del partido, sin pasar de medianoche", () => {
    expect(sumarMinutos("18:30", 90)).toBe("20:00");
    expect(sumarMinutos("22:30", 60)).toBe("23:30");
    expect(sumarMinutos("23:00", 60)).toBeNull();
  });
  test("duración en palabras", () => {
    expect(textoDuracion(90)).toBe("1 hora y media");
    expect(textoDuracion(45)).toBe("45 minutos");
  });
});

describe("partidosDeInicio", () => {
  const con = (fecha: string, horaInicio: string, r: Partial<NonNullable<HoraAgenda["reserva"]>> = {}) =>
    hora({ slotId: `${fecha}${horaInicio}`, fecha, horaInicio, reserva: { ...reserva, monto: 1000, ...r } });

  test("hoy: solo confirmados, por hora y con su suma", () => {
    const r = partidosDeInicio(
      [con("2026-12-22", "20:00:00"), con("2026-12-22", "18:00:00"), con("2026-12-22", "19:00:00", { estado: "pendiente_validacion" })],
      "2026-12-22"
    );
    expect(r.deHoy.map((h) => h.horaInicio)).toEqual(["18:00:00", "20:00:00"]);
    expect(r.entranHoy).toBe(2000);
    expect(r.proximo).toBeUndefined();
  });
  test("sin partidos hoy, el próximo es el más cercano", () => {
    const r = partidosDeInicio([con("2026-12-24", "18:00:00"), con("2026-12-23", "21:00:00"), hora({ fecha: "2026-12-22" })], "2026-12-22");
    expect(r.deHoy).toEqual([]);
    expect(r.proximo?.fecha).toBe("2026-12-23");
  });
});

test("la ruta de una hora la abre en la agenda", () => {
  expect(rutaDeHora(hora({ canchaId: "c 1&x" }))).toBe("/admin/agenda?dia=2026-12-25&cancha=c+1%26x&hora=18%3A00");
});
