import { describe, expect, it, vi, beforeEach } from "vitest";
import { renderHook } from "@testing-library/react";

const success = vi.fn();
vi.mock("sonner", () => ({ toast: { success: (m: string) => success(m) } }));

import { useAvisoAlTerminar } from "./useAvisoAlTerminar";

describe("useAvisoAlTerminar", () => {
  beforeEach(() => success.mockReset());

  it("espera a que la transición termine de pintar para mostrar el aviso", () => {
    const { result, rerender } = renderHook(({ pending }) => useAvisoAlTerminar(pending), { initialProps: { pending: true } });
    result.current("Horario bloqueado.");
    rerender({ pending: true });
    expect(success).not.toHaveBeenCalled();
    rerender({ pending: false });
    expect(success).toHaveBeenCalledWith("Horario bloqueado.");
  });

  it("muestra el aviso una sola vez", () => {
    const { result, rerender } = renderHook(({ pending }) => useAvisoAlTerminar(pending), { initialProps: { pending: true } });
    result.current("Listo.");
    rerender({ pending: false });
    rerender({ pending: true });
    rerender({ pending: false });
    expect(success).toHaveBeenCalledTimes(1);
  });
});
