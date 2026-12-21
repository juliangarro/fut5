import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { Input } from "./input";
import { SelectNativo } from "./select-nativo";

const CAJA = ["h-[52px]", "rounded-full", "border-input", "bg-card"];

describe("SelectNativo", () => {
  it("tiene la misma caja que Input, para que no se desalineen lado a lado", () => {
    render(
      <>
        <Input aria-label="campo" />
        <SelectNativo aria-label="lista">
          <option>uno</option>
        </SelectNativo>
      </>,
    );
    const campo = screen.getByLabelText("campo");
    const lista = screen.getByLabelText("lista");
    for (const clase of CAJA) {
      expect(campo).toHaveClass(clase);
      expect(lista).toHaveClass(clase);
    }
  });
});
