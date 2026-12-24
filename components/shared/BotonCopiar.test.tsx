import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("sonner", () => ({ toast }));

import { BotonCopiar } from "./BotonCopiar";

describe("BotonCopiar", () => {
  it("copia y lo dice en el botón, sin aviso aparte que tape el botón de pago", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });
    render(<BotonCopiar texto="88887777" que="el número" />);
    fireEvent.click(screen.getByRole("button", { name: "Copiar el número" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Copiado el número" })).toBeInTheDocument());
    expect(writeText).toHaveBeenCalledWith("88887777");
    expect(toast.success).not.toHaveBeenCalled();
  });

  it("si no puede copiar, avisa para copiar a mano", async () => {
    Object.assign(navigator, { clipboard: { writeText: vi.fn().mockRejectedValue(new Error("no")) } });
    render(<BotonCopiar texto="88887777" que="el número" />);
    fireEvent.click(screen.getByRole("button", { name: "Copiar el número" }));
    await waitFor(() => expect(toast.error).toHaveBeenCalled());
  });
});
