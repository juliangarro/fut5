import { describe, expect, it } from "vitest";
import { act, render, renderHook } from "@testing-library/react";
import { AvisosLeidos, useContadorAvisos } from "./AvisosLeidos";

describe("contador de avisos", () => {
  it("se apaga al abrir Avisos y vuelve si llega uno nuevo", () => {
    const { result, rerender } = renderHook(({ n }) => useContadorAvisos(n), { initialProps: { n: 1 } });
    expect(result.current).toBe(1);
    act(() => {
      render(<AvisosLeidos />);
    });
    expect(result.current).toBe(0);
    // El layout todavía manda 1 (no se volvió a pedir): sigue apagado.
    rerender({ n: 1 });
    expect(result.current).toBe(0);
    // Llegó otro aviso: el servidor manda 2.
    rerender({ n: 2 });
    expect(result.current).toBe(2);
  });
});
