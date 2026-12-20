import { describe, expect, test } from "vitest";
import { formatearTelefono } from "./telefono";

describe("formatearTelefono", () => {
  test("con o sin +506 se ve igual", () => {
    expect(formatearTelefono("+50688882222")).toBe("8888 2222");
    expect(formatearTelefono("88882222")).toBe("8888 2222");
  });
  test("vacío o raro no rompe", () => {
    expect(formatearTelefono(null)).toBe("");
    expect(formatearTelefono("123")).toBe("123");
  });
});
