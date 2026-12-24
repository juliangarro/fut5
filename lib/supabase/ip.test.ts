import { describe, expect, it } from "vitest";
import { ipDeLaPersona } from "./ip";

const con = (valor?: string) => ipDeLaPersona(new Headers(valor ? { "x-forwarded-for": valor } : {}));

describe("ipDeLaPersona", () => {
  it("toma la primera dirección de la lista", () => {
    expect(con("201.10.20.30, 10.0.0.1")).toBe("201.10.20.30");
    expect(con("2803:1500::1")).toBe("2803:1500::1");
  });

  it("devuelve null si falta o no es una IP", () => {
    expect(con()).toBeNull();
    expect(con("unknown")).toBeNull();
  });
});
