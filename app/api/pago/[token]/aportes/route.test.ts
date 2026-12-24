import type { NextRequest } from "next/server";
import { describe, expect, test, vi } from "vitest";
import { crearSupabaseMock } from "@/tests/helpers/supabaseMock";

const mockServicio = vi.fn();
vi.mock("@/lib/supabase/service-role", () => ({ createServiceRoleClient: () => mockServicio() }));

const { POST } = await import("./route");

function pedir(cuerpo: unknown, rpc: { data: unknown; error?: unknown }) {
  const mock = crearSupabaseMock({ rpc });
  mockServicio.mockReturnValue(mock);
  const request = new Request("http://x", { method: "POST", body: JSON.stringify(cuerpo) }) as NextRequest;
  return { mock, respuesta: POST(request, { params: Promise.resolve({ token: "t1" }) }) };
}

describe("crear un aporte", () => {
  test("el monto lo decide la base", async () => {
    const { mock, respuesta } = pedir({ nombre: " Beto " }, { data: [{ aporte_id: "a1", monto: 6666 }] });
    const res = await respuesta;
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ aporteId: "a1", monto: 6666 });
    expect(mock.rpc).toHaveBeenCalledWith("crear_aporte", expect.objectContaining({ p_token: "t1", p_nombre: "Beto" }));
  });

  test("sin nombre no llega a la base", async () => {
    const { mock, respuesta } = pedir({ nombre: " " }, { data: null });
    expect((await respuesta).status).toBe(400);
    expect(mock.rpc).not.toHaveBeenCalled();
  });

  test.each([
    ["DC404", 404],
    ["22P02", 404],
    ["DC409", 409],
    ["XX000", 500],
  ])("error %s de la base responde %i", async (code, status) => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { respuesta } = pedir({ nombre: "Beto" }, { data: null, error: { code, message: "detalle" } });
    expect((await respuesta).status).toBe(status);
  });
});
