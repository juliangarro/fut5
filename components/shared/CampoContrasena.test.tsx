import { fireEvent, render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { CampoContrasena } from "./CampoContrasena";

test("muestra y vuelve a ocultar lo escrito, sin perderlo", () => {
  render(<CampoContrasena aria-label="Contraseña" name="password" />);
  const campo = screen.getByLabelText("Contraseña");
  fireEvent.change(campo, { target: { value: "Clave<1>" } });
  expect(campo).toHaveAttribute("type", "password");
  fireEvent.click(screen.getByRole("button", { name: "Mostrar clave" }));
  expect(campo).toHaveAttribute("type", "text");
  expect(campo).toHaveValue("Clave<1>");
  fireEvent.click(screen.getByRole("button", { name: "Ocultar clave" }));
  expect(campo).toHaveAttribute("type", "password");
});
