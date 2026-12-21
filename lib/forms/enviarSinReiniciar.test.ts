import { describe, expect, test, vi } from "vitest";
import { enviarSinReiniciar } from "./enviarSinReiniciar";

// React 19 vacía el formulario al terminar una acción pasada por `action`.
// En el login eso borraba el correo después de una contraseña incorrecta.
describe("enviarSinReiniciar", () => {
  test("evita el envío nativo, pasa los datos a la acción y no vacía los campos", () => {
    const form = document.createElement("form");
    form.innerHTML = '<input name="email" value="ana@staging.test" /><input name="password" value="x" />';
    document.body.appendChild(form);
    const accion = vi.fn();
    const evento = { preventDefault: vi.fn(), currentTarget: form } as unknown as React.FormEvent<HTMLFormElement>;

    enviarSinReiniciar(accion)(evento);

    expect(evento.preventDefault).toHaveBeenCalledOnce();
    expect(accion).toHaveBeenCalledOnce();
    const fd = accion.mock.calls[0][0] as FormData;
    expect(fd.get("email")).toBe("ana@staging.test");
    expect((form.elements.namedItem("email") as HTMLInputElement).value).toBe("ana@staging.test");
  });
});
