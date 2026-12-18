import { describe, expect, test, vi } from "vitest";
import { crearSupabaseMock } from "@/tests/helpers/supabaseMock";

const mockCreateClient = vi.fn();
vi.mock("@/lib/supabase/server", () => ({ createClient: () => mockCreateClient() }));
const mockServicio = vi.fn();
vi.mock("@/lib/supabase/service-role", () => ({ createServiceRoleClient: () => mockServicio() }));
const { POST } = await import("./route");

const req = (body: unknown) =>
  new Request("http://localhost/api/push/suscripcion", { method: "POST", body: JSON.stringify(body) }) as never;

describe("POST /api/push/suscripcion", () => {
  test("sin sesión -> 401", async () => {
    mockCreateClient.mockReturnValue(crearSupabaseMock({ usuario: null }));
    expect((await POST(req({}))).status).toBe(401);
  });
  test("endpoint que no es https -> 400", async () => {
    mockCreateClient.mockReturnValue(crearSupabaseMock({ usuario: { id: "u" } }));
    expect((await POST(req({ endpoint: "http://x", keys: { p256dh: "p", auth: "a" } }))).status).toBe(400);
  });
  test("suscripción válida pasa a este usuario aunque el navegador fuera de otra cuenta", async () => {
    mockCreateClient.mockReturnValue(crearSupabaseMock({ usuario: { id: "u" } }));
    const servicio = crearSupabaseMock({});
    mockServicio.mockReturnValue(servicio);
    const res = await POST(req({ endpoint: "https://push.example/1", keys: { p256dh: "p", auth: "a" } }));
    expect(res.status).toBe(200);
    expect(servicio.from).toHaveBeenCalledWith("push_suscripciones");
    expect(servicio.from).toHaveBeenCalledTimes(2);
  });
});
