import { describe, expect, test } from "vitest";
import { destinoSeguro } from "./destinoSeguro";

describe("destinoSeguro", () => {
  test("respeta rutas internas", () => {
    expect(destinoSeguro("/futbolero/reservas", "futbolero")).toBe("/futbolero/reservas");
  });
  test.each(["//evil.com", "/\\evil.com", "https://evil.com", ""])("rechaza %s y usa el panel del rol", (next) => {
    expect(destinoSeguro(next, "admin_cancha")).toBe("/admin");
    expect(destinoSeguro(next, "futbolero")).toBe("/futbolero");
  });
});
