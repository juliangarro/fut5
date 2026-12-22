import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

vi.mock("@/components/shared/Enlace", () => ({
  default: ({ href, children, ...props }: { href: string; children?: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

import { PantallaError } from "./PantallaError";

describe("PantallaError", () => {
  it("'Probar de nuevo' vuelve a pedir la pantalla y no promete un canal que no existe", () => {
    const retry = vi.fn();
    render(<PantallaError retry={retry} hrefInicio="/futbolero" />);
    fireEvent.click(screen.getByRole("button", { name: "Probar de nuevo" }));
    expect(retry).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("link", { name: "Ir al inicio" })).toHaveAttribute("href", "/futbolero");
    expect(screen.queryByText(/contanos/i)).toBeNull();
  });
});
