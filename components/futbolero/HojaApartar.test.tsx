import { beforeEach, describe, expect, test, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const { apartarHora, router } = vi.hoisted(() => ({ apartarHora: vi.fn(), router: { push: vi.fn(), refresh: vi.fn() } }));
vi.mock("@/app/futbolero/canchas/actions", () => ({ apartarHora }));
vi.mock("next/navigation", async (original) => ({
  ...(await original<typeof import("next/navigation")>()),
  useRouter: () => router,
  usePathname: () => "/futbolero/canchas",
}));

import { HojaApartar } from "./HojaApartar";

const elegida = {
  hora: { id: "s1", fecha: "2099-12-26", hora_inicio: "19:00:00", hora_fin: "20:00:00", precio: 18000 },
  cancha: { nombre: "El Sol Sur", fotoUrl: null },
};

beforeEach(() => vi.clearAllMocks());

describe("HojaApartar", () => {
  test("dice qué se aparta y cuánto cuesta, y no aparta nada hasta tocar el botón", async () => {
    apartarHora.mockResolvedValue({ reservaId: "r1" });
    const { unmount } = render(<HojaApartar elegida={elegida} onCerrar={vi.fn()} />);
    expect(screen.getByText("El Sol Sur")).toBeInTheDocument();
    expect(screen.getByText("₡18.000")).toBeInTheDocument();
    expect(apartarHora).not.toHaveBeenCalled();
    await userEvent.setup().click(screen.getByRole("button", { name: "Apartar y pagar" }));
    expect(apartarHora).toHaveBeenCalledWith("s1");
    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/futbolero/reservas/r1"));
    expect(router.refresh).not.toHaveBeenCalled();
    unmount();
    expect(router.refresh).toHaveBeenCalledOnce();
  });

  test("si otra persona ganó la hora, lo dice y ofrece ver otras", async () => {
    apartarHora.mockResolvedValue({ error: "Esa hora ya no está libre. Elegí otra." });
    const onCerrar = vi.fn();
    const user = userEvent.setup();
    render(<HojaApartar elegida={elegida} onCerrar={onCerrar} />);
    await user.click(screen.getByRole("button", { name: "Apartar y pagar" }));
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("ya no está libre"));
    await user.click(screen.getByRole("button", { name: "Ver otras horas" }));
    expect(onCerrar).toHaveBeenCalled();
  });

  test("con el tope de reservas lleva a Mis reservas, no a otras horas", async () => {
    apartarHora.mockResolvedValue({ error: "Ya tenés varias reservas sin confirmar.", tope: true });
    render(<HojaApartar elegida={elegida} onCerrar={vi.fn()} />);
    await userEvent.setup().click(screen.getByRole("button", { name: "Apartar y pagar" }));
    expect(await screen.findByRole("link", { name: "Ver mis reservas" })).toHaveAttribute("href", "/futbolero/reservas");
    expect(screen.queryByRole("button", { name: "Ver otras horas" })).toBeNull();
  });

  test("sin conexión avisa y deja intentar de nuevo", async () => {
    apartarHora.mockRejectedValue(new TypeError("Failed to fetch"));
    render(<HojaApartar elegida={elegida} onCerrar={vi.fn()} />);
    await userEvent.setup().click(screen.getByRole("button", { name: "Apartar y pagar" }));
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("Revisá tu conexión"));
    expect(screen.getByRole("button", { name: "Apartar y pagar" })).toBeEnabled();
  });
});
