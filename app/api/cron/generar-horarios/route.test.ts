import { beforeEach, describe, expect, test, vi } from "vitest";
import { crearSupabaseMock } from "@/tests/helpers/supabaseMock";

const mockService = vi.fn();
vi.mock("@/lib/supabase/service-role", () => ({ createServiceRoleClient: () => mockService() }));
const { GET } = await import("./route");

const req = (auth?: string) =>
  new Request("http://localhost/api/cron/generar-horarios", { headers: auth ? { authorization: auth } : {} }) as never;

beforeEach(() => {
  process.env.CRON_SECRET = "s";
});

describe("GET /api/cron/generar-horarios", () => {
  test("sin secreto -> 401", async () => {
    expect((await GET(req("Bearer otro"))).status).toBe(401);
  });
  test("genera para todas las canchas", async () => {
    const mock = crearSupabaseMock({ rpc: { data: 12, error: null } });
    mockService.mockReturnValue(mock);
    const res = await GET(req("Bearer s"));
    expect(res.status).toBe(200);
    expect(mock.rpc).toHaveBeenCalledWith("generar_slots_desde_reglas", {});
    expect(await res.json()).toEqual({ ok: true, creados: 12 });
  });
});
