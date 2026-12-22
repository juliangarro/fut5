import { describe, expect, test } from "vitest";
import { contarPendientes } from "./contarPendientes";
import { crearSupabaseMock } from "@/tests/helpers/supabaseMock";

describe("contarPendientes", () => {
  test("admin sin canchas -> 0 sin consultar nada más", async () => {
    const supabase = crearSupabaseMock({ tablas: { canchas: [{ data: [] }] } });
    const resultado = await contarPendientes(supabase as never, "admin-1");
    expect(resultado).toBe(0);
  });

  test("admin con canchas pero sin slots cargados -> 0", async () => {
    const supabase = crearSupabaseMock({
      tablas: {
        canchas: [{ data: [{ id: "cancha-1" }] }],
        slots: [{ data: [] }],
      },
    });
    const resultado = await contarPendientes(supabase as never, "admin-1");
    expect(resultado).toBe(0);
  });

  test("suma las reservas por revisar y los aportes de cobros grupales", async () => {
    const supabase = crearSupabaseMock({
      tablas: {
        canchas: [{ data: [{ id: "cancha-1" }] }],
        slots: [{ data: [{ id: "slot-1" }, { id: "slot-2" }] }],
        reservas: [{ data: null, count: 3 }, { data: [{ id: "grupal-1" }] }],
        aportes: [{ data: null, count: 2 }],
      },
    });
    expect(await contarPendientes(supabase as never, "admin-1")).toBe(5);
  });

  test("sin cobros grupales abiertos no consulta aportes", async () => {
    const supabase = crearSupabaseMock({
      tablas: {
        canchas: [{ data: [{ id: "cancha-1" }] }],
        slots: [{ data: [{ id: "slot-1" }] }],
        reservas: [{ data: null, count: 1 }, { data: [] }],
      },
    });
    expect(await contarPendientes(supabase as never, "admin-1")).toBe(1);
  });
});
