import { beforeEach, describe, expect, test, vi } from "vitest";
import { crearSupabaseMock } from "@/tests/helpers/supabaseMock";

const mockCreateClient = vi.fn();
vi.mock("@/lib/supabase/server", () => ({ createClient: () => mockCreateClient() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));

const { eliminarSlot, bloquearSlot } = await import("./actions");

beforeEach(() => vi.clearAllMocks());

describe("eliminarSlot", () => {
  test("slot con historial de reservas -> error que sugiere bloquear, sin borrar", async () => {
    const supabase = crearSupabaseMock({ tablas: { reservas: [{ data: null, error: null, count: 2 }] } });
    mockCreateClient.mockReturnValue(supabase);
    expect(await eliminarSlot("c1", "s1")).toEqual({
      error: "Este horario ya tuvo reservas, así que no se puede borrar. Podés bloquearlo.",
    });
    expect(supabase.from).not.toHaveBeenCalledWith("slots");
  });

  test("reserva creada entre el chequeo y el delete (FK 23503) -> mensaje claro", async () => {
    mockCreateClient.mockReturnValue(
      crearSupabaseMock({
        tablas: {
          reservas: [{ data: null, error: null, count: 0 }],
          slots: [{ data: null, error: { code: "23503", message: "fk" } }],
        },
      })
    );
    expect(await eliminarSlot("c1", "s1")).toEqual({ error: "Alguien acaba de reservar este horario. Recargá la página." });
  });

  test("sin historial -> borra", async () => {
    mockCreateClient.mockReturnValue(
      crearSupabaseMock({
        tablas: { reservas: [{ data: null, error: null, count: 0 }], slots: [{ data: [{ id: "s1" }], error: null }] },
      })
    );
    expect(await eliminarSlot("c1", "s1")).toEqual({ ok: true });
  });
});

describe("bloquearSlot", () => {
  test("el slot ya no está disponible (ninguna fila actualizada) -> error, no pisa la reserva", async () => {
    const supabase = crearSupabaseMock({ tablas: { slots: [{ data: [], error: null }] } });
    mockCreateClient.mockReturnValue(supabase);
    const r = await bloquearSlot("c1", "s1");
    expect("error" in r).toBe(true);
    const builder = supabase.from.mock.results[0].value as { eq: ReturnType<typeof vi.fn> };
    expect(builder.eq).toHaveBeenCalledWith("estado", "disponible");
  });

  test("disponible -> bloqueado", async () => {
    mockCreateClient.mockReturnValue(crearSupabaseMock({ tablas: { slots: [{ data: [{ id: "s1" }], error: null }] } }));
    expect(await bloquearSlot("c1", "s1")).toEqual({ ok: true });
  });
});
