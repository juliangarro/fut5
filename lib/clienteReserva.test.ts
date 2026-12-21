import { describe, expect, test } from "vitest";
import { idsDeFutboleros, nombreCliente } from "./clienteReserva";

describe("clienteReserva", () => {
  test("ids sin nulos ni repetidos", () =>
    expect(idsDeFutboleros([{ futbolero_id: "a" }, { futbolero_id: null }, { futbolero_id: "a" }])).toEqual(["a"]));
  test("nombre del jugador con cuenta", () => expect(nombreCliente({ futbolero_id: "a" }, new Map([["a", "Ana"]]))).toBe("Ana"));
  test("nombre del cliente manual", () =>
    expect(nombreCliente({ futbolero_id: null, cliente_nombre: "Juan" }, new Map())).toBe("Juan (manual)"));
});
