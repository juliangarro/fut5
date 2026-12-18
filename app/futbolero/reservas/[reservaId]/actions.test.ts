import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { crearSupabaseMock } from "@/tests/helpers/supabaseMock";

const mockCreateClient = vi.fn();
vi.mock("@/lib/supabase/server", () => ({ createClient: () => mockCreateClient() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const { calificarReserva } = await import("./actions");

const reservaPropia = { data: { estado: "confirmada", futbolero_id: "u1", slot_id: "s1" }, error: null };

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-18T18:00:00Z")); // 12:00 del 18 en CR
});
afterEach(() => vi.useRealTimers());

function mock(slotFecha: string, insert: { data: null; error: unknown } = { data: null, error: null }) {
  const supabase = crearSupabaseMock({
    usuario: { id: "u1" },
    tablas: {
      reservas: [reservaPropia],
      slots: [{ data: { fecha: slotFecha, cancha_id: "c1" }, error: null }],
      calificaciones: [insert],
    },
  });
  mockCreateClient.mockReturnValue(supabase);
  return supabase;
}

describe("calificarReserva", () => {
  test("puntaje inválido -> error sin tocar la base", async () => {
    const supabase = mock("2026-12-17");
    expect(await calificarReserva("r1", 7)).toEqual({ error: "Elegí de 1 a 5 estrellas." });
    expect(supabase.from).not.toHaveBeenCalled();
  });

  test("partido de hoy -> todavía no se puede", async () => {
    mock("2026-12-18");
    expect(await calificarReserva("r1", 4)).toEqual({ error: "Podés calificar la cancha después de jugar el partido." });
  });

  test("ya calificada (unique violation) -> mensaje claro", async () => {
    mock("2026-12-17", { data: null, error: { code: "23505", message: "dup" } });
    expect(await calificarReserva("r1", 4)).toEqual({ error: "Ya calificaste esta reserva." });
  });

  test("ok -> inserta con la cancha del slot", async () => {
    const supabase = mock("2026-12-17");
    expect(await calificarReserva("r1", 4)).toEqual({ ok: true });
    const idx = supabase.from.mock.calls.findIndex((c) => c[0] === "calificaciones");
    const builder = supabase.from.mock.results[idx].value as { insert: ReturnType<typeof vi.fn> };
    expect(builder.insert).toHaveBeenCalledWith({ cancha_id: "c1", futbolero_id: "u1", reserva_id: "r1", puntaje: 4 });
  });
});
