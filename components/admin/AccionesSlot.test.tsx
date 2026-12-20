import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

vi.mock("@/app/admin/canchas/[canchaId]/slots/nueva/horarios-actions", () => ({
  alternarBloqueo: vi.fn(),
  cambiarPrecio: vi.fn(),
}));

import { AccionesSlot } from "./AccionesSlot";
import { cambiarPrecio } from "@/app/admin/canchas/[canchaId]/slots/nueva/horarios-actions";

describe("AccionesSlot", () => {
  it("permite cancelar el cambio de precio sin guardar", async () => {
    const user = userEvent.setup();
    render(<AccionesSlot canchaId="c" slotId="s" estado="disponible" precio={18000} />);
    await user.click(screen.getByRole("button", { name: "Precio" }));
    const input = screen.getByLabelText("Precio nuevo");
    await user.clear(input);
    await user.type(input, "20000");
    await user.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(cambiarPrecio).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Precio" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Precio" }));
    expect(screen.getByLabelText("Precio nuevo")).toHaveValue(18000);
  });

  it("no muestra acciones para un horario reservado", () => {
    const { container } = render(<AccionesSlot canchaId="c" slotId="s" estado="reservado" precio={18000} />);
    expect(container).toBeEmptyDOMElement();
  });
});
