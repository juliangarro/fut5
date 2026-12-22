import { describe, expect, test } from "vitest";
import { franjaDeHora } from "./franjas";

describe("franjaDeHora", () => {
  test.each([
    ["06:00", "manana"],
    ["11:59", "manana"],
    ["12:00", "tarde"],
    ["17:59", "tarde"],
    ["18:00", "noche"],
    ["23:00", "noche"],
  ] as const)("%s -> %s", (hora, esperado) => {
    expect(franjaDeHora(hora)).toBe(esperado);
  });
});
