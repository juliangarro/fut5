import { beforeEach, describe, expect, test, vi } from "vitest";
import { crearSupabaseMock } from "@/tests/helpers/supabaseMock";

const mockCreateClient = vi.fn();
vi.mock("@/lib/supabase/server", () => ({
  createClient: () => mockCreateClient(),
  createClienteDeEntrada: () => mockCreateClient(),
}));
vi.mock("next/headers", () => ({ headers: async () => new Headers({ host: "app.test" }) }));
const redirect = vi.fn((url: string) => {
  throw new Error(`REDIRECT:${url}`);
});
vi.mock("next/navigation", () => ({ redirect: (u: string) => redirect(u) }));

const { login, recuperarPassword, logout, cerrarSesion } = await import("./actions");

function form(campos: Record<string, string>) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(campos)) fd.set(k, v);
  return fd;
}

function clienteConAuth(auth: Record<string, unknown>, rol = "futbolero") {
  const mock = crearSupabaseMock({ usuario: null, tablas: { usuarios: [{ data: { rol } }] } });
  Object.assign(mock.auth, auth);
  return mock;
}

beforeEach(() => {
  redirect.mockClear();
});

describe("login", () => {
  test("sin contraseña no intenta entrar", async () => {
    const res = await login(undefined, form({ email: "a@b.cr" }));
    expect(res).toMatchObject({ error: "Correo y contraseña son requeridos." });
  });

  test("contraseña incorrecta -> error genérico, sin redirección", async () => {
    const signInWithPassword = vi.fn(async () => ({ data: { user: null }, error: { code: "invalid_credentials" } }));
    mockCreateClient.mockReturnValue(clienteConAuth({ signInWithPassword }));
    const res = await login(undefined, form({ email: "A@B.cr ", password: "x" }));
    expect(signInWithPassword).toHaveBeenCalledWith({ email: "a@b.cr", password: "x" });
    expect(res).toEqual({ error: "Correo o contraseña incorrectos.", email: expect.any(String) });
    expect(redirect).not.toHaveBeenCalled();
  });

  test("correo sin confirmar -> lo dice", async () => {
    const signInWithPassword = vi.fn(async () => ({ data: { user: null }, error: { code: "email_not_confirmed" } }));
    mockCreateClient.mockReturnValue(clienteConAuth({ signInWithPassword }));
    const res = await login(undefined, form({ email: "a@b.cr", password: "x" }));
    expect(res?.error).toMatch(/confirmaste/);
  });

  test("credenciales correctas -> panel del rol; ignora un next externo", async () => {
    const signInWithPassword = vi.fn(async () => ({ data: { user: { id: "u1" } }, error: null }));
    mockCreateClient.mockReturnValue(clienteConAuth({ signInWithPassword }, "admin_cancha"));
    await expect(login(undefined, form({ email: "a@b.cr", password: "x", next: "//evil.com" }))).rejects.toThrow(
      "REDIRECT:/admin"
    );
  });
});

describe("recuperarPassword", () => {
  test("misma respuesta exista o no la cuenta, con enlace al callback", async () => {
    const resetPasswordForEmail = vi.fn(async () => ({ data: {}, error: { message: "User not found" } }));
    mockCreateClient.mockReturnValue(clienteConAuth({ resetPasswordForEmail }));
    const res = await recuperarPassword(undefined, form({ email: "nadie@b.cr" }));
    expect(res).toEqual({ enviado: true });
    expect(resetPasswordForEmail).toHaveBeenCalledWith("nadie@b.cr", {
      redirectTo: "https://app.test/auth/callback?next=%2Fauth%2Fset-password%3Fmodo%3Drecuperar",
    });
  });
});

describe("cerrar sesión", () => {
  test("sin JavaScript: cierra la sesión y vuelve al login con el aviso", async () => {
    const signOut = vi.fn(async () => ({ error: null }));
    mockCreateClient.mockReturnValue(clienteConAuth({ signOut }));
    await expect(logout()).rejects.toThrow("REDIRECT:/login?sesion=cerrada");
    expect(signOut).toHaveBeenCalledTimes(1);
    expect(signOut).toHaveBeenCalledWith({ scope: "local" });
  });

  test("cierra solo este navegador, no los otros dispositivos de la cuenta", async () => {
    const signOut = vi.fn(async () => ({ error: null }));
    mockCreateClient.mockReturnValue(clienteConAuth({ signOut }));
    await expect(cerrarSesion()).resolves.toEqual({ ok: true });
    expect(signOut).toHaveBeenCalledTimes(1);
    expect(signOut).toHaveBeenCalledWith({ scope: "local" });
  });

  test("si Auth falla, igual termina (supabase-js ya borró las cookies)", async () => {
    const signOut = vi.fn(async () => ({ error: { message: "sin red" } }));
    mockCreateClient.mockReturnValue(clienteConAuth({ signOut }));
    await expect(cerrarSesion()).resolves.toEqual({ ok: true });
  });
});
