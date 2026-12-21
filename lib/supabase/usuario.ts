import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { createClient } from "./server";
import { ENCABEZADO_USUARIO } from "./middleware";

/**
 * Usuario de la sesión para Server Components (páginas y layouts).
 *
 * El middleware (proxy.ts) ya verificó la sesión en este mismo pedido y dejó
 * el id en un encabezado que el navegador no puede falsificar (lo borra antes
 * de escribirlo). Leerlo ahorra una ida y vuelta a Supabase Auth por página:
 * con la base lejos de las funciones, cada una cuesta cerca de 70 ms.
 * `cache` comparte el resultado entre el layout y la página del mismo pedido.
 *
 * Server Actions y Route Handlers siguen usando auth.getUser(): cambian datos
 * y conviene que verifiquen por su cuenta.
 */
export const usuarioActual = cache(async (): Promise<{ id: string } | null> => {
  const id = (await headers()).get(ENCABEZADO_USUARIO);
  if (id) return { id };
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user ? { id: user.id } : null;
});
