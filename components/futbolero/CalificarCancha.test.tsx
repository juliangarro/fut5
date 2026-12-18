import { describe, expect, test, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CalificarCancha } from "./CalificarCancha";

describe("CalificarCancha", () => {
  test("el botón está deshabilitado hasta elegir estrellas, y envía el puntaje elegido", async () => {
    const onCalificar = vi.fn().mockResolvedValue({ ok: true });
    render(<CalificarCancha reservaId="r1" nombreCancha="El Estadio" onCalificar={onCalificar} />);

    const enviar = screen.getByRole("button", { name: "Enviar calificación" });
    expect(enviar).toBeDisabled();

    await userEvent.click(screen.getByRole("button", { name: "4 estrellas" }));
    await userEvent.click(enviar);

    expect(onCalificar).toHaveBeenCalledWith("r1", 4);
    expect(await screen.findByText("¡Gracias! Tu calificación ayuda a otros futboleros.")).toBeInTheDocument();
  });

  test("muestra el error que devuelve el server", async () => {
    const onCalificar = vi.fn().mockResolvedValue({ error: "Ya calificaste esta reserva." });
    render(<CalificarCancha reservaId="r1" nombreCancha="El Estadio" onCalificar={onCalificar} />);
    await userEvent.click(screen.getByRole("button", { name: "2 estrellas" }));
    await userEvent.click(screen.getByRole("button", { name: "Enviar calificación" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Ya calificaste esta reserva.");
  });

  test("si ya calificó, muestra su puntaje sin formulario", () => {
    render(
      <CalificarCancha reservaId="r1" nombreCancha="El Estadio" puntajeExistente={5} onCalificar={vi.fn()} />
    );
    expect(screen.getByText("Tu calificación")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Enviar calificación" })).not.toBeInTheDocument();
  });
});
