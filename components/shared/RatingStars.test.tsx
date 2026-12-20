import { describe, expect, test, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { RatingStars } from "./RatingStars";

describe("RatingStars", () => {
  test("solo lectura: una imagen con el puntaje, sin botones", () => {
    render(<RatingStars puntaje={4} />);
    expect(screen.getByRole("img", { name: "4 de 5 estrellas" })).toBeInTheDocument();
    expect(screen.queryAllByRole("button")).toHaveLength(0);
  });

  test("como entrada: radios con nombre y el elegido marcado", async () => {
    const onChange = vi.fn();
    render(<RatingStars puntaje={3} onChange={onChange} />);
    expect(screen.getByRole("radio", { name: "3 estrellas" })).toHaveAttribute("aria-checked", "true");
    await userEvent.click(screen.getByRole("radio", { name: "1 estrella" }));
    expect(onChange).toHaveBeenCalledWith(1);
  });
});
