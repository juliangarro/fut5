import { describe, expect, test, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { SubirComprobante } from "./SubirComprobante";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("@/components/shared/ComprobanteUploader", () => ({
  ComprobanteUploader: ({ onExito }: { onExito?: () => void }) => (
    <button type="button" onClick={() => onExito?.()}>
      Enviar comprobante
    </button>
  ),
}));

describe("SubirComprobante", () => {
  test("antes de enviar muestra hasta cuándo se aparta el horario", () => {
    render(<SubirComprobante reservaId="r1" venceA="13:33" />);
    expect(screen.getByText(/antes de las 13:33, o el horario se libera/)).toBeInTheDocument();
  });

  test("con el comprobante enviado ya no dice que el horario se libera", () => {
    render(<SubirComprobante reservaId="r1" venceA="13:33" />);
    fireEvent.click(screen.getByText("Enviar comprobante"));
    expect(screen.queryByText(/o el horario se libera/)).toBeNull();
    expect(push).toHaveBeenCalledWith("/futbolero/reservas/r1", { transitionTypes: ["nav-adelante"] });
  });
});
