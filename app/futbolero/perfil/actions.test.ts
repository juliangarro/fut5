import { describe, expect, test, vi } from "vitest";
import { crearSupabaseMock } from "@/tests/helpers/supabaseMock";

const mockCreateClient = vi.fn();
vi.mock("@/lib/supabase/server", () => ({ createClient: () => mockCreateClient() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const { actualizarPerfil } = await import("./actions");

function form(nombre: string, telefono: string) {
  const fd = new FormData();
  fd.set("nombre", nombre);
  fd.set("telefono", telefono);
  return fd;
}

describe("actualizarPerfil", () => {
  test("datos inválidos -> error sin tocar la base", async () => {
    const supabase = crearSupabaseMock({ usuario: { id: "u1" } });
    mockCreateClient.mockReturnValue(supabase);
    expect(await actualizarPerfil(undefined, form("", ""))).toEqual({ error: "Ingresá tu nombre." });
    expect(supabase.from).not.toHaveBeenCalled();
  });

  test("ok -> actualiza solo nombre y teléfono normalizado de la propia fila", async () => {
    const supabase = crearSupabaseMock({ usuario: { id: "u1" }, tablas: { usuarios: [{ data: null, error: null }] } });
    mockCreateClient.mockReturnValue(supabase);
    expect(await actualizarPerfil(undefined, form("Ana", "8888-1234"))).toEqual({ exito: true });
    const builder = supabase.from.mock.results[0].value as {
      update: ReturnType<typeof vi.fn>;
      eq: ReturnType<typeof vi.fn>;
    };
    expect(builder.update).toHaveBeenCalledWith({ nombre: "Ana", telefono: "88881234" });
    expect(builder.eq).toHaveBeenCalledWith("id", "u1");
  });
});
