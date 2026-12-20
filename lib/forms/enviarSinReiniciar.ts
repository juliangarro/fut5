import { startTransition, type FormEvent } from "react";

// Envía un formulario a una acción de `useActionState` sin el reinicio
// automático de React 19. Pasando la acción por `action`, React vacía los
// campos al terminar, aunque la acción devuelva un error: la persona tenía
// que volver a escribir su correo. El `action` del <form> se deja igual
// para que el formulario siga andando sin JavaScript.
export function enviarSinReiniciar(accion: (datos: FormData) => void) {
  return (evento: FormEvent<HTMLFormElement>) => {
    evento.preventDefault();
    const datos = new FormData(evento.currentTarget);
    startTransition(() => accion(datos));
  };
}
