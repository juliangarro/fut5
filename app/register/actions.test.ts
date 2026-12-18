import { describe, expect, test, vi } from "vitest";
import { crearSupabaseMock } from "@/tests/helpers/supabaseMock";
import { VERSION_LEGAL } from "@/lib/legal";

const mockCreateClient = vi.fn();
vi.mock("@/lib/supabase/server", () => ({ createClient: () => mockCreateClient() }));
vi.mock("next/headers", () => ({ headers: async () => new Headers({ host: "app.test" }) }));
vi.mock("next/navigation", () => ({
  redirect: (u: string) => {
    throw new Error(`REDIRECT:${u}`);
  },
}));

const { registrar } = await import("./actions");

function form(campos: Record<string, string>) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(campos)) fd.set(k, v);
  return fd;
}

const base = { nombre: "Ana", email: "ana@b.cr", password: "12345678", rol: "futbolero" };

describe("registrar", () => {
  test("sin aceptar términos no crea la cuenta", async () => {
    const signUp = vi.fn();
    const mock = crearSupabaseMock({});
    Object.assign(mock.auth, { signUp });
    mockCreateClient.mockReturnValue(mock);
    const res = await registrar(undefined, form(base));
    expect(res && "error" in res && res.error).toMatch(/aceptar/);
    expect(signUp).not.toHaveBeenCalled();
  });

  test("manda la versión legal aceptada en la metadata y pide confirmar correo si no hay sesión", async () => {
    const signUp = vi.fn(async () => ({ data: { session: null, user: { id: "u1" } }, error: null }));
    const mock = crearSupabaseMock({});
    Object.assign(mock.auth, { signUp });
    mockCreateClient.mockReturnValue(mock);
    const res = await registrar(undefined, form({ ...base, acepta_terminos: "on" }));
    expect(res).toEqual({ exitoRequiereConfirmacion: true });
    expect(signUp).toHaveBeenCalledWith(
      expect.objectContaining({
        email: "ana@b.cr",
        options: expect.objectContaining({
          data: { nombre: "Ana", rol: "futbolero", consentimiento_version: VERSION_LEGAL },
        }),
      })
    );
  });

  test("contraseña corta -> error", async () => {
    const res = await registrar(undefined, form({ ...base, password: "123", acepta_terminos: "on" }));
    expect(res && "error" in res && res.error).toMatch(/8 caracteres/);
  });
});
