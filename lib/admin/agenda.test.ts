import { describe, expect, test } from "vitest";
import { agruparPorFecha, cargarAgenda, type FilaAgenda } from "./agenda";
import { crearSupabaseMock } from "@/tests/helpers/supabaseMock";

const fila = (p: Partial<FilaAgenda>): FilaAgenda => ({
  reservaId: "r",
  fecha: "2026-12-20",
  horaInicio: "18:00:00",
  horaFin: "19:00:00",
  canchaId: "c",
  canchaNombre: "A",
  cliente: "Ana",
  estado: "confirmada",
  monto: 1000,
  manual: false,
  asistencia: null,
  ...p,
});

describe("agruparPorFecha", () => {
  test("agrupa por día y ordena por hora dentro del día", () => {
    const g = agruparPorFecha([
      fila({ reservaId: "3", fecha: "2026-12-21" }),
      fila({ reservaId: "2", horaInicio: "20:00:00" }),
      fila({ reservaId: "1", horaInicio: "07:00:00" }),
    ]);
    expect(g.map((x) => x.fecha)).toEqual(["2026-12-20", "2026-12-21"]);
    expect(g[0].filas.map((f) => f.reservaId)).toEqual(["1", "2"]);
  });
});

describe("cargarAgenda", () => {
  test("sin canchas devuelve vacío sin más consultas", async () => {
    const mock = crearSupabaseMock({ tablas: { canchas: [{ data: [] }] } });
    expect(await cargarAgenda(mock as never, "a", "2026-12-01", "2026-12-31", null)).toEqual([]);
    expect(mock.from).toHaveBeenCalledTimes(1);
  });
  test("une reserva, horario, cancha y nombre del cliente", async () => {
    const mock = crearSupabaseMock({
      tablas: {
        canchas: [{ data: [{ id: "c1", nombre: "Norte" }] }],
        slots: [{ data: [{ id: "s1", cancha_id: "c1", fecha: "2026-12-20", hora_inicio: "18:00:00", hora_fin: "19:00:00" }] }],
        reservas: [{ data: [{ id: "r1", slot_id: "s1", futbolero_id: "u1", estado: "pendiente_validacion", monto: 15000 }] }],
        usuarios: [{ data: [{ id: "u1", nombre: "Ana Soto" }] }],
      },
    });
    const filas = await cargarAgenda(mock as never, "a", "2026-12-01", "2026-12-31", null);
    expect(filas).toEqual([
      expect.objectContaining({ reservaId: "r1", canchaNombre: "Norte", cliente: "Ana Soto", estado: "pendiente_validacion", monto: 15000 }),
    ]);
  });
});
