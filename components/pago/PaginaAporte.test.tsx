import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { PaginaAporte } from "./PaginaAporte";

vi.mock("next/navigation", () => ({ usePathname: () => "/pago/t1" }));

const resumen = {
  reserva: { id: "r1", estado: "creada", monto: 20000 },
  cancha: { nombre: "La Bombonera", numeroSinpe: "88887777" },
  slot: { fecha: "2027-01-10", horaInicio: "18:00:00", horaFin: "19:00:00" },
  organizadorNombre: "Ana",
  cantidadAportes: 3,
  montoPorAporte: 6667,
  aportesConfirmados: 0,
  aportes: [] as { id: string; nombre: string; estado: string; motivoRechazo?: string }[],
};

function responder(cambios: Partial<typeof resumen>) {
  vi.stubGlobal("fetch", vi.fn(async (_url: string, init?: RequestInit) =>
    init?.method === "POST"
      ? Response.json({ aporteId: "a9", monto: 6666 })
      : Response.json({ ...resumen, ...cambios })
  ));
}

beforeEach(() => localStorage.clear());
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("PaginaAporte", () => {
  test("muestra y recuerda el monto que devolvió el servidor", async () => {
    responder({});
    render(<PaginaAporte token="t1" />);
    fireEvent.change(await screen.findByLabelText(/nombre/i), { target: { value: "Beto" } });
    fireEvent.submit(screen.getByLabelText(/nombre/i).closest("form")!);
    expect(await screen.findByText("₡6.666")).toBeTruthy();
    expect(JSON.parse(localStorage.getItem("dale-aporte-t1")!)).toEqual([{ id: "a9", monto: 6666 }]);
  });

  test("al volver sigue con el mismo pago en vez de pedir el nombre", async () => {
    localStorage.setItem("dale-aporte-t1", JSON.stringify({ id: "a9", monto: 6666 }));
    responder({ aportes: [{ id: "a9", nombre: "Beto", estado: "comprobante_subido" }] });
    render(<PaginaAporte token="t1" />);
    expect(await screen.findByText(/ya enviaste tu parte/)).toBeTruthy();
    expect(screen.queryByLabelText(/nombre/i)).toBeNull();
  });

  test("un pago rechazado muestra el motivo y deja mandar otra captura", async () => {
    localStorage.setItem("dale-aporte-t1", JSON.stringify({ id: "a9", monto: 6666 }));
    responder({ aportes: [{ id: "a9", nombre: "Beto", estado: "rechazado", motivoRechazo: "No me llegó" }] });
    render(<PaginaAporte token="t1" />);
    expect(await screen.findByText(/No me llegó/)).toBeTruthy();
    expect(fetch).toHaveBeenCalledWith("/api/pago/t1?aporte=a9");
  });

  test("con el monto cubierto no pide plata", async () => {
    responder({ montoPorAporte: 0 });
    render(<PaginaAporte token="t1" />);
    expect(await screen.findByText(/no hace falta pagar/)).toBeTruthy();
    expect(screen.queryByLabelText(/nombre/i)).toBeNull();
  });

  const conMio = (estado: string) => {
    localStorage.setItem("dale-aporte-t1", JSON.stringify({ id: "a9", monto: 6666 }));
    return { aportes: [{ id: "a9", nombre: "Beto", estado }] };
  };

  test("al terminar hay una salida y los datos del partido", async () => {
    responder(conMio("comprobante_subido"));
    render(<PaginaAporte token="t1" />);
    const salida = await screen.findByRole("link", { name: "Conocer Dale Cancha" });
    expect(salida.getAttribute("href")).toBe("/");
    expect(screen.getByText("La Bombonera")).toBeTruthy();
    expect(screen.getByText(/6:00/)).toBeTruthy();
  });

  test("con sesión abierta la salida lleva a la app", async () => {
    responder(conMio("comprobante_subido"));
    render(<PaginaAporte token="t1" conSesion />);
    expect(await screen.findByRole("link", { name: "Ir a Dale Cancha" })).toBeTruthy();
  });

  test("tocar pagar por otra persona no pierde el pago propio", async () => {
    responder(conMio("comprobante_subido"));
    render(<PaginaAporte token="t1" />);
    fireEvent.click(await screen.findByRole("button", { name: /otra persona/ }));
    expect(screen.getByLabelText(/nombre/i)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Volver a mi pago" }));
    expect(screen.getByText(/ya enviaste tu parte/)).toBeTruthy();
  });

  test("con el monto completo no ofrece pagar por otra persona", async () => {
    responder({ ...conMio("confirmado"), montoPorAporte: 0 });
    render(<PaginaAporte token="t1" />);
    expect(await screen.findByText(/Tu parte ya está pagada/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /otra persona/ })).toBeNull();
  });

  test("con la reserva confirmada el link sigue mostrando el partido", async () => {
    responder({ ...conMio("confirmado"), reserva: { ...resumen.reserva, estado: "confirmada" } });
    render(<PaginaAporte token="t1" />);
    expect(await screen.findByRole("heading", { name: "El partido está confirmado" })).toBeTruthy();
    expect(screen.getByText("La Bombonera")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Conocer Dale Cancha" })).toBeTruthy();
  });

  test("al volver a la página se entera de que confirmaron su pago", async () => {
    responder(conMio("comprobante_subido"));
    render(<PaginaAporte token="t1" />);
    await screen.findByText(/ya enviaste tu parte/);
    responder(conMio("confirmado"));
    fireEvent(document, new Event("visibilitychange"));
    expect(await screen.findByText(/Tu parte ya está pagada/)).toBeTruthy();
  });

  test("quien paga por dos personas ve los dos pagos, y el rechazado se puede corregir", async () => {
    const dos = [{ id: "a1", monto: 6667 }, { id: "a2", monto: 6667 }];
    localStorage.setItem("dale-aporte-t1", JSON.stringify(dos));
    responder({
      aportes: [
        { id: "a1", nombre: "Beto", estado: "rechazado", motivoRechazo: "No me llegó" },
        { id: "a2", nombre: "Caro", estado: "comprobante_subido" },
      ],
    });
    render(<PaginaAporte token="t1" />);
    expect(await screen.findByText(/No me llegó/)).toBeTruthy();
    expect(fetch).toHaveBeenCalledWith("/api/pago/t1?aporte=a1,a2");
    fireEvent.click(screen.getByRole("button", { name: "Volver a mi pago" }));
    expect(screen.getByText("Beto")).toBeTruthy();
    expect(screen.getByText("Rechazado")).toBeTruthy();
    expect(screen.queryByText(/nada más/)).toBeNull();
    expect(screen.getByText("En revisión")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Enviar otra captura" }));
    expect(screen.getByText(/No me llegó/)).toBeTruthy();
  });

  test("anotar a otra persona suma un pago y conserva el anterior", async () => {
    localStorage.setItem("dale-aporte-t1", JSON.stringify({ id: "a1", monto: 6667 }));
    responder({ aportes: [{ id: "a1", nombre: "Beto", estado: "comprobante_subido" }] });
    render(<PaginaAporte token="t1" />);
    fireEvent.click(await screen.findByRole("button", { name: /otra persona/ }));
    fireEvent.change(screen.getByLabelText(/nombre/i), { target: { value: "Caro" } });
    fireEvent.submit(screen.getByLabelText(/nombre/i).closest("form")!);
    expect(await screen.findByText("₡6.666")).toBeTruthy();
    expect(JSON.parse(localStorage.getItem("dale-aporte-t1")!).map((a: { id: string }) => a.id)).toEqual(["a1", "a9"]);
  });
});
