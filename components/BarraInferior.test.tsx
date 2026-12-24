import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { ALIAS_FUTBOLERO } from "@/lib/navegacion";
import { BarraInferior, type ItemBarraInferior } from "./BarraInferior";

let ruta = "/futbolero/canchas";
vi.mock("next/navigation", () => ({ usePathname: () => ruta, useRouter: () => ({}) }));

const ITEMS: ItemBarraInferior[] = [
  { href: "/futbolero/canchas", label: "Buscar", icono: "search" },
  { href: "/futbolero/reservas", label: "Mis reservas", icono: "calendar" },
  { href: "/futbolero/avisos", label: "Avisos", icono: "bell" },
  { href: "/futbolero/perfil", label: "Perfil", icono: "user", contador: 1, leyenda: "1 solicitud de amistad" },
];
const dibujar = () => render(<BarraInferior items={ITEMS} raiz="/futbolero" alias={ALIAS_FUTBOLERO} />);

describe("BarraInferior del jugador", () => {
  beforeEach(() => {
    ruta = "/futbolero/canchas";
  });
  test.each([
    ["/futbolero/canchas/abc", "Buscar"],
    ["/futbolero/reservas/abc", "Mis reservas"],
    ["/futbolero/equipos/abc", "Perfil"],
    ["/futbolero/jugadores/abc", "Perfil"],
  ])("en %s sigue a la vista y marca %s", (pantalla, pestaña) => {
    ruta = pantalla;
    dibujar();
    expect(screen.getAllByRole("link")).toHaveLength(4);
    expect(screen.getByRole("link", { current: "page" })).toHaveTextContent(pestaña);
  });
  test("el contador se lee con sus palabras", () => {
    dibujar();
    expect(screen.getByLabelText("1 solicitud de amistad")).toHaveTextContent("1");
  });
});
