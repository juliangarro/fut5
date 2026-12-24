import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { PaginaAporte } from "./PaginaAporte";

const resumen = {
  reserva: { id: "r1", estado: "creada", monto: 20000 },
  cancha: { nombre: "La Bombonera", numeroSinpe: "88887777" },
  slot: { fecha: "2027-01-10", horaInicio: "18:00:00", horaFin: "19:00:00" },
  organizadorNombre: "Ana",
  cantidadAportes: 3,
  montoPorAporte: 6667,
  confirmados: 0,
  motivoRechazo: null as string | null,
  aportes: [] as { id: string; nombre: string; estado: string }[],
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
    expect(JSON.parse(localStorage.getItem("dale-aporte-t1")!)).toEqual({ id: "a9", monto: 6666 });
  });

  test("al volver sigue con el mismo pago en vez de pedir el nombre", async () => {
    localStorage.setItem("dale-aporte-t1", JSON.stringify({ id: "a9", monto: 6666 }));
    responder({ aportes: [{ id: "a9", nombre: "Beto", estado: "comprobante_subido" }] });
    render(<PaginaAporte token="t1" />);
    expect(await screen.findByText(/Comprobante enviado/)).toBeTruthy();
    expect(screen.queryByLabelText(/nombre/i)).toBeNull();
  });

  test("un pago rechazado muestra el motivo y deja mandar otra captura", async () => {
    localStorage.setItem("dale-aporte-t1", JSON.stringify({ id: "a9", monto: 6666 }));
    responder({ aportes: [{ id: "a9", nombre: "Beto", estado: "rechazado" }], motivoRechazo: "No me llegó" });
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
});
