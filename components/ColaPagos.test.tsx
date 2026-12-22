import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { ColaPagos, type Pago } from "./ColaPagos";

function item(id: string, nombre: string): Pago {
  return {
    tipo: "reserva",
    id,
    canchaNombre: "El Sol Norte",
    nombre,
    telefono: null,
    fecha: "2026-12-26",
    horaInicio: "11:00:00",
    monto: 20000,
    comprobanteUrlFirmada: null,
  };
}

describe("ColaPagos", () => {
  let resolver: (r: Response) => void;
  const fetchMock = vi.fn(
    () => new Promise<Response>((r) => {
      resolver = r;
    })
  );

  beforeEach(() => {
    vi.stubGlobal("fetch", fetchMock);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    fetchMock.mockClear();
    refresh.mockClear();
  });

  it("al confirmar, saca la reserva de la cola sin esperar al servidor y abre la siguiente", async () => {
    const user = userEvent.setup();
    render(<ColaPagos pagos={[item("r1", "Ana Jiménez"), item("r2", "Beto Ramírez")]} hoy="2026-12-21" />);

    const confirmar = screen.getByRole("button", { name: "Sí, confirmar reserva" });
    await user.click(confirmar);
    // Mientras viaja el pedido el botón queda apagado: un doble toque no manda dos.
    expect(confirmar).toBeDisabled();
    await user.click(confirmar);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    resolver(new Response(JSON.stringify({ ok: true }), { status: 200 }));
    await waitFor(() => expect(screen.queryByText("Ana Jiménez")).not.toBeInTheDocument());
    expect(screen.getByText("Beto Ramírez")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sí, confirmar reserva" })).toBeEnabled();
    expect(refresh).toHaveBeenCalled();
  });

  it("si el servidor rechaza, la reserva se queda en la cola", async () => {
    const user = userEvent.setup();
    render(<ColaPagos pagos={[item("r1", "Ana Jiménez")]} hoy="2026-12-21" />);
    await user.click(screen.getByRole("button", { name: "Sí, confirmar reserva" }));
    resolver(new Response(JSON.stringify({ error: "Ya no está en revisión." }), { status: 409 }));
    expect(await screen.findByRole("button", { name: "Sí, confirmar reserva" })).toBeEnabled();
    expect(screen.getByText("Ana Jiménez")).toBeInTheDocument();
  });

  it("con la última reserva resuelta muestra que está al día", async () => {
    const user = userEvent.setup();
    render(<ColaPagos pagos={[item("r1", "Ana Jiménez")]} hoy="2026-12-21" />);
    await user.click(screen.getByRole("button", { name: "Sí, confirmar reserva" }));
    resolver(new Response(JSON.stringify({ ok: true }), { status: 200 }));
    expect(await screen.findByText("No hay pagos por revisar")).toBeInTheDocument();
  });

  it("rechazar pide el motivo y no manda nada sin él", async () => {
    const user = userEvent.setup();
    render(<ColaPagos pagos={[{ ...item("a1", "Memo"), tipo: "aporte", organizador: "Ana" }]} hoy="2026-12-21" />);
    await user.click(screen.getByRole("button", { name: "No, rechazar" }));
    await user.click(await screen.findByRole("button", { name: "Rechazar" }));
    expect(await screen.findByText("Escribí por qué.")).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
    await user.type(screen.getByLabelText("Motivo"), "No me llegó");
    await user.click(screen.getByRole("button", { name: "Rechazar" }));
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/aportes/a1/rechazar",
      expect.objectContaining({ body: JSON.stringify({ motivo: "No me llegó" }) })
    );
  });
});
