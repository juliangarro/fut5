import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { crearSupabaseMock } from "@/tests/helpers/supabaseMock";

const mockCreateServiceRoleClient = vi.fn();
vi.mock("@/lib/supabase/service-role", () => ({
  createServiceRoleClient: () => mockCreateServiceRoleClient(),
}));

const { GET } = await import("./route");

function req(authHeader?: string) {
  return new Request("http://localhost/api/cron/generar-slots", {
    headers: authHeader ? { authorization: authHeader } : {},
  }) as never;
}

const ORIGINAL_ENV = process.env.CRON_SECRET;

const reglaLunes = {
  id: "regla-1",
  cancha_id: "cancha-1",
  dias_semana: [0, 1, 2, 3, 4, 5, 6],
  hora_inicio: "18:00:00",
  hora_fin: "20:00:00",
  duracion_bloque_minutos: 60,
  precio: 15000,
};

beforeEach(() => {
  process.env.CRON_SECRET = "el-secreto";
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-21T12:00:00Z")); // lunes 06:00 en CR
});

afterEach(() => {
  process.env.CRON_SECRET = ORIGINAL_ENV;
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("GET /api/cron/generar-slots", () => {
  test("CRON_SECRET no configurado -> 401", async () => {
    delete process.env.CRON_SECRET;
    const res = await GET(req("Bearer undefined"));
    expect(res.status).toBe(401);
  });

  test("secret incorrecto -> 401", async () => {
    const res = await GET(req("Bearer otro"));
    expect(res.status).toBe(401);
  });

  test("error leyendo reglas -> 500", async () => {
    mockCreateServiceRoleClient.mockReturnValue(
      crearSupabaseMock({ tablas: { reglas_horario: [{ data: null, error: { message: "boom" } }] } })
    );
    const res = await GET(req("Bearer el-secreto"));
    expect(res.status).toBe(500);
  });

  test("inserta 14 días de slots sin pisar existentes", async () => {
    const supabase = crearSupabaseMock({
      tablas: { reglas_horario: [{ data: [reglaLunes], error: null }], slots: [{ data: null, error: null }] },
    });
    mockCreateServiceRoleClient.mockReturnValue(supabase);

    const res = await GET(req("Bearer el-secreto"));

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, reglas: 1, slotsIntentados: 28 });
    const slotsBuilder = supabase.from.mock.results.find((_, i) => supabase.from.mock.calls[i][0] === "slots")!
      .value as { upsert: ReturnType<typeof vi.fn> };
    const [filas, opciones] = slotsBuilder.upsert.mock.calls[0];
    expect(opciones).toEqual({ onConflict: "cancha_id,fecha,hora_inicio", ignoreDuplicates: true });
    expect(filas[0]).toMatchObject({ fecha: "2026-12-21", hora_inicio: "18:00", regla_recurrente_id: "regla-1" });
    expect(filas.at(-1)).toMatchObject({ fecha: "2027-01-03", hora_inicio: "19:00" });
  });

  test("sin reglas activas -> 200 sin tocar slots", async () => {
    const supabase = crearSupabaseMock({ tablas: { reglas_horario: [{ data: [], error: null }] } });
    mockCreateServiceRoleClient.mockReturnValue(supabase);
    const res = await GET(req("Bearer el-secreto"));
    expect(await res.json()).toEqual({ ok: true, reglas: 0, slotsIntentados: 0 });
    expect(supabase.from).not.toHaveBeenCalledWith("slots");
  });
});
