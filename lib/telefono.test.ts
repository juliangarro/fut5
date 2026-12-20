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

describe("normalizarSinpe", () => {
  test("acepta celulares con o sin +506, espacios y guiones", async () => {
    const { normalizarSinpe } = await import("./telefono");
    expect(normalizarSinpe("8888-8888")).toBe("88888888");
    expect(normalizarSinpe("+506 7000 1234")).toBe("70001234");
    expect(normalizarSinpe("60001234")).toBe("60001234");
  });
  test("rechaza números cortos, fijos o con letras", async () => {
    const { normalizarSinpe } = await import("./telefono");
    expect(normalizarSinpe("123")).toBeNull();
    expect(normalizarSinpe("22223333")).toBeNull();
    expect(normalizarSinpe("8888-888a")).toBeNull();
  });
});

describe("normalizarTelefonoCR", () => {
  test("acepta 8 dígitos con o sin +506", async () => {
    const { normalizarTelefonoCR } = await import("./telefono");
    expect(normalizarTelefonoCR("8888 7777")).toBe("88887777");
    expect(normalizarTelefonoCR("+506 2222-3333")).toBe("22223333");
  });
  test("rechaza números incompletos", async () => {
    const { normalizarTelefonoCR } = await import("./telefono");
    expect(normalizarTelefonoCR("12")).toBeNull();
  });
});
