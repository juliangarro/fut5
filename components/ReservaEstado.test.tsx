import { act } from "react";
import { describe, expect, test, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ReservaEstado } from "./ReservaEstado";
import { toast } from "sonner";

const { realtimeState, mockRefresh } = vi.hoisted(() => ({
  realtimeState: { cb: null as null | ((payload: { new: unknown }) => void) },
  mockRefresh: vi.fn(),
}));

vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({
    auth: { getSession: () => Promise.resolve({ data: { session: null }, error: null }) },
    channel: () => ({
      on: (_evento: string, _filtro: unknown, cb: (payload: { new: unknown }) => void) => {
        realtimeState.cb = cb;
        return { subscribe: () => ({}) };
      },
    }),
    removeChannel: vi.fn(),
  }),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: mockRefresh, push: vi.fn(), back: vi.fn(), replace: vi.fn() }),
  // Los enlaces (components/shared/Enlace.tsx) leen la ruta para elegir la transición.
  usePathname: () => "/futbolero/reservas/r1",
}));

vi.mock("sonner", () => ({
  toast: { info: vi.fn(), error: vi.fn(), success: vi.fn() },
}));

function reservaBase(overrides: Partial<Parameters<typeof ReservaEstado>[0]["reservaInicial"]> = {}) {
  return {
    id: "reserva-1",
    estado: "creada" as const,
    monto: 10000,
    motivo_rechazo: null,
    expira_at: null,
    comprobante_subido_at: null,
    modo_cobro: "individual" as const,
    token_cobro: null,
    cantidad_aportes: null,
    ...overrides,
  };
}

function renderReservaEstado(props: Partial<Parameters<typeof ReservaEstado>[0]> = {}) {
  const onCancelar = props.onCancelar ?? vi.fn();
  return {
    onCancelar,
    ...render(
      <ReservaEstado
        reservaInicial={reservaBase()}
        comprobanteUrl={null}
        cancha={{ nombre: "Cancha Test", numero_sinpe: "88888888", foto: null }}
        slot={{ fecha: "2026-09-20", hora_inicio: "18:00:00", hora_fin: "19:00:00" }}
        onCancelar={onCancelar}
        aportesIniciales={[]}
        origenSitio="https://example.com"
        cobroGrupalHabilitado={false}
        {...props}
      />
    ),
  };
}

beforeEach(() => {
  realtimeState.cb = null;
  vi.clearAllMocks();
});

vi.mock("@/components/shared/ComprobanteUploader", () => ({
  ComprobanteUploader: ({ onExito }: { onExito?: () => void }) => (
    <button type="button" onClick={onExito}>
      Enviar a la cancha
    </button>
  ),
}));

describe("ReservaEstado", () => {
  test("pagar: número, monto y plazo en una sola pantalla", () => {
    renderReservaEstado({ reservaInicial: reservaBase({ expira_at: "2099-09-20T19:33:00Z" }) });
    expect(screen.getByText("8888 8888")).toBeInTheDocument();
    expect(screen.getByText("₡10.000")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Copiar el número" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Copiar el monto" })).toBeInTheDocument();
    expect(screen.getByText(/la 1:33\sp\.m\.$/)).toBeInTheDocument();
  });

  test("con la captura enviada lo dice y ya no habla del plazo", async () => {
    renderReservaEstado({ reservaInicial: reservaBase({ expira_at: "2099-09-20T19:33:00Z" }) });
    await userEvent.setup().click(screen.getByRole("button", { name: "Enviar a la cancha" }));
    expect(screen.getByRole("heading", { name: "Listo, ya enviaste el pago" })).toBeInTheDocument();
    expect(screen.queryByText(/La hora es tuya/)).not.toBeInTheDocument();
    expect(mockRefresh).toHaveBeenCalled();
  });

  test("al vencer el plazo, la pantalla de pago se actualiza sola", () => {
    vi.useFakeTimers();
    try {
      renderReservaEstado({ reservaInicial: reservaBase({ expira_at: new Date(Date.now() + 60_000).toISOString() }) });
      act(() => void vi.advanceTimersByTime(59_000));
      expect(mockRefresh).not.toHaveBeenCalled();
      act(() => void vi.advanceTimersByTime(3_000));
      expect(mockRefresh).toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });

  test("con el comprobante en revisión no muestra vencimiento (decisión 20 dic)", () => {
    renderReservaEstado({
      reservaInicial: reservaBase({
        estado: "pendiente_validacion",
        comprobante_subido_at: "2026-09-19T20:00:00Z",
        expira_at: "2026-09-19T20:30:00Z",
      }),
    });
    expect(screen.getByText("La cancha revisa el pago. La hora sigue apartada para vos.")).toBeInTheDocument();
    expect(screen.queryByText(/Vence/)).not.toBeInTheDocument();
  });

  test("toma los datos nuevos del servidor después de un refresh (link de cobro grupal)", () => {
    const props = {
      comprobanteUrl: null,
      cancha: { nombre: "Cancha Test", numero_sinpe: "88888888", foto: null },
      slot: { fecha: "2099-09-20", hora_inicio: "18:00:00", hora_fin: "19:00:00" },
      onCancelar: vi.fn(),
      aportesIniciales: [],
      origenSitio: "https://example.com",
      cobroGrupalHabilitado: true,
    };
    const { rerender } = render(<ReservaEstado reservaInicial={reservaBase()} {...props} />);
    expect(screen.queryByText(/example.com\/pago\/tok-1/)).not.toBeInTheDocument();
    rerender(
      <ReservaEstado
        reservaInicial={reservaBase({ modo_cobro: "grupal", token_cobro: "tok-1", cantidad_aportes: 3 })}
        {...props}
      />
    );
    expect(screen.getByText(/example.com\/pago\/tok-1/)).toBeInTheDocument();
  });

  test("una reserva rechazada ofrece elegir otro horario en la misma cancha", () => {
    renderReservaEstado({
      reservaInicial: reservaBase({ estado: "rechazada", motivo_rechazo: "El monto no se ve" }),
      cancha: { id: "cancha-1", nombre: "Cancha Test", numero_sinpe: "88888888", foto: null },
    });
    expect(screen.getByText("Motivo: El monto no se ve")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Elegir otra hora" })).toHaveAttribute("href", "/futbolero/canchas/cancha-1?dia=2026-09-20");
  });

  test("una reserva confirmada no muestra 'Elegir otra hora'", () => {
    renderReservaEstado({
      reservaInicial: reservaBase({ estado: "confirmada" }),
      cancha: { id: "cancha-1", nombre: "Cancha Test", numero_sinpe: "88888888", foto: null },
    });
    expect(screen.queryByRole("link", { name: "Elegir otra hora" })).not.toBeInTheDocument();
  });

  test("cancelación exitosa cierra el diálogo de confirmación", async () => {
    const user = userEvent.setup();
    const onCancelar = vi.fn().mockResolvedValue(undefined);
    renderReservaEstado({ onCancelar });

    await user.click(screen.getByRole("button", { name: "Cancelar reserva" }));
    expect(screen.getByText("¿Cancelar esta reserva?")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Sí, cancelar" }));

    await waitFor(() => expect(onCancelar).toHaveBeenCalledWith("reserva-1"));
    await waitFor(() => expect(screen.queryByText("¿Cancelar esta reserva?")).not.toBeInTheDocument());
    expect(toast.error).not.toHaveBeenCalled();
  });

  // Regresión de esta sesión: antes, un rechazo de la Server Action (ej. el
  // estado ya cambió por otro lado mientras el diálogo estaba abierto)
  // quedaba como promesa sin manejar — sin toast, sin cerrar el diálogo.
  test("cancelación fallida muestra un toast de error y no deja la promesa sin manejar", async () => {
    const user = userEvent.setup();
    const onCancelar = vi.fn().mockRejectedValue(new Error("La reserva ya no está en creada."));
    renderReservaEstado({ onCancelar });

    await user.click(screen.getByRole("button", { name: "Cancelar reserva" }));
    await user.click(screen.getByRole("button", { name: "Sí, cancelar" }));

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("La reserva ya no está en creada."));
    await waitFor(() => expect(screen.queryByText("¿Cancelar esta reserva?")).not.toBeInTheDocument());
    expect(mockRefresh).toHaveBeenCalled();
  });

  test("una actualización realtime cambia el estado mostrado", async () => {
    renderReservaEstado();
    expect(screen.getByRole("heading", { name: "Pagá por SINPE Móvil" })).toBeInTheDocument();

    // El componente espera a auth.getSession() (una promesa) antes de
    // suscribirse — hay que dejar que ese microtask corra antes de que
    // realtimeState.cb quede seteado.
    await waitFor(() => expect(realtimeState.cb).not.toBeNull());

    act(() => {
      realtimeState.cb?.({ new: { ...reservaBase(), estado: "confirmada" } });
    });

    await waitFor(() => expect(screen.getByText("Confirmada")).toBeInTheDocument());
    expect(toast.info).toHaveBeenCalledWith("Tu reserva pasó a: Confirmada");
  });
});
