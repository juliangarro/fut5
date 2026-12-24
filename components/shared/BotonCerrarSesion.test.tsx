import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { UnrecognizedActionError } from "next/dist/client/components/unrecognized-action-error";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const { cerrarSesion, signOut, toastError, replace } = vi.hoisted(() => ({
  cerrarSesion: vi.fn(),
  signOut: vi.fn(async () => ({ error: null })),
  toastError: vi.fn(),
  replace: vi.fn(),
}));
vi.mock("@/app/login/actions", () => ({ cerrarSesion, logout: vi.fn() }));
vi.mock("@/lib/supabase/client", () => ({ createClient: () => ({ auth: { signOut } }) }));
vi.mock("sonner", () => ({ toast: { error: toastError } }));

import { BotonCerrarSesion } from "./BotonCerrarSesion";

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal("location", { replace });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

test("después de un despliegue la sesión se cierra desde el navegador", async () => {
  cerrarSesion.mockRejectedValue(new UnrecognizedActionError("acción vieja"));
  render(<BotonCerrarSesion />);
  fireEvent.click(screen.getByRole("button"));
  await waitFor(() => expect(replace).toHaveBeenCalledWith("/login?sesion=cerrada"));
  expect(signOut).toHaveBeenCalledWith({ scope: "local" });
  expect(toastError).not.toHaveBeenCalled();
});

test("sin conexión lo dice y deja probar de nuevo", async () => {
  cerrarSesion.mockRejectedValue(new TypeError("Failed to fetch"));
  render(<BotonCerrarSesion />);
  fireEvent.click(screen.getByRole("button"));
  await waitFor(() => expect(toastError).toHaveBeenCalled());
  expect(signOut).not.toHaveBeenCalled();
  expect(replace).not.toHaveBeenCalled();
  expect(screen.getByRole("button")).toBeEnabled();
});
