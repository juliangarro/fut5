import { describe, expect, test, vi } from "vitest";
import { vencerReservasAlVuelo } from "./vencerAlVuelo";

describe("vencerReservasAlVuelo", () => {
  test("pide el vencimiento por RPC", async () => {
    const rpc = vi.fn(async () => ({ data: null, error: null }));
    await vencerReservasAlVuelo({ rpc } as never);
    expect(rpc).toHaveBeenCalledWith("expirar_reservas_vencidas");
  });
  test("un fallo de red no rompe la página", async () => {
    const rpc = vi.fn(async () => {
      throw new Error("red caída");
    });
    await expect(vencerReservasAlVuelo({ rpc } as never)).resolves.toBeUndefined();
  });
});
