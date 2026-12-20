import { describe, expect, test, vi } from "vitest";
import { render, screen } from "@testing-library/react";

vi.mock("./actions", () => ({ establecerPassword: vi.fn() }));

import { SetPasswordForm } from "./SetPasswordForm";

describe("SetPasswordForm", () => {
  test("al recuperar la contraseña no habla de activar la cuenta", () => {
    render(<SetPasswordForm recuperar />);
    expect(screen.getByRole("heading", { name: "Elegí una contraseña nueva" })).toBeInTheDocument();
    expect(screen.queryByText(/activar tu cuenta/)).not.toBeInTheDocument();
  });

  test("con una invitación pide crear la contraseña para activar la cuenta", () => {
    render(<SetPasswordForm recuperar={false} />);
    expect(screen.getByRole("heading", { name: "Creá tu contraseña" })).toBeInTheDocument();
  });
});
