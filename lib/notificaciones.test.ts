import { afterEach, describe, expect, test, vi } from "vitest";

const sendNotification = vi.fn();
vi.mock("web-push", () => ({ setVapidDetails: vi.fn(), sendNotification: (...a: unknown[]) => sendNotification(...a) }));
const { notificar } = await import("./notificaciones");

function servicio(subs: unknown[]) {
  const insert = vi.fn(async () => ({ error: null }));
  const del = vi.fn(() => ({ eq: vi.fn(async () => ({ error: null })) }));
  const from = vi.fn((tabla: string) => {
    if (tabla === "notificaciones") return { insert };
    if (tabla === "push_suscripciones") return { select: () => ({ eq: async () => ({ data: subs }) }), delete: del };
    return { select: () => ({ eq: () => ({ single: async () => ({ data: null }) }) }) };
  });
  return { from, insert, del };
}

afterEach(() => {
  delete process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  delete process.env.VAPID_PRIVATE_KEY;
  sendNotification.mockReset();
});

const aviso = { tipo: "t", titulo: "T", cuerpo: "C", url: "/x" };

describe("notificar", () => {
  test("sin llaves VAPID guarda el aviso en la app y no intenta push", async () => {
    const s = servicio([{ id: "1", endpoint: "https://e", p256dh: "p", auth: "a" }]);
    await notificar(s as never, "u1", aviso);
    expect(s.insert).toHaveBeenCalledWith(expect.objectContaining({ user_id: "u1", canal: "in_app", titulo: "T" }));
    expect(sendNotification).not.toHaveBeenCalled();
  });

  test("con llaves manda push y borra suscripciones vencidas (410)", async () => {
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY = "pub";
    process.env.VAPID_PRIVATE_KEY = "priv";
    sendNotification.mockRejectedValueOnce({ statusCode: 410 }).mockResolvedValueOnce({});
    const s = servicio([
      { id: "vieja", endpoint: "https://e1", p256dh: "p", auth: "a" },
      { id: "buena", endpoint: "https://e2", p256dh: "p", auth: "a" },
    ]);
    await notificar(s as never, "u1", aviso);
    expect(sendNotification).toHaveBeenCalledTimes(2);
    expect(s.del).toHaveBeenCalledTimes(1);
  });
});
