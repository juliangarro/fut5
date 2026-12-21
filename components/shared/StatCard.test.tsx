import { describe, expect, test } from "vitest";
import { render, screen } from "@testing-library/react";
import { StatCard } from "./StatCard";

describe("StatCard", () => {
  test("una cantidad se compara en palabras, sin signo doble ni 'pts'", () => {
    render(<StatCard label="Reservas hoy" value="0" delta={-1} unidadDelta="cantidad" caption="que ayer" />);
    expect(screen.getByText("1 menos que ayer")).toBeInTheDocument();
    expect(screen.queryByText(/pts/)).toBeNull();
  });

  test("una cantidad que sube dice 'más'", () => {
    render(<StatCard label="Reservas hoy" value="3" delta={2} unidadDelta="cantidad" caption="que ayer" />);
    expect(screen.getByText("2 más que ayer")).toBeInTheDocument();
  });

  test("un porcentaje mantiene el signo", () => {
    render(<StatCard label="Ingresos" value="₡1" delta={12} caption="vs. semana pasada" />);
    expect(screen.getByText(/\+12% vs\. semana pasada/)).toBeInTheDocument();
  });
});
