import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { Database } from "@/lib/types/database";

const RUTAS_FUTBOLERO = "/futbolero";
const RUTAS_ADMIN = "/admin";

/**
 * Id del usuario ya verificado por este middleware, para que las páginas no
 * vuelvan a preguntarle a Supabase Auth en el mismo pedido (ver
 * lib/supabase/usuario.ts). Se borra siempre el que mande el navegador.
 */
export const ENCABEZADO_USUARIO = "x-dale-usuario";

export async function updateSession(request: NextRequest) {
  request.headers.delete(ENCABEZADO_USUARIO);
  let response = NextResponse.next({ request });

  const supabase = createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  // IMPORTANTE: no eliminar. getClaims() refresca el token si expiró y
  // verifica la firma del JWT: con llaves asimétricas lo hace sin ir al
  // servidor de Auth; con la llave simétrica de siempre, llama a getUser().
  const { data: datosSesion } = await supabase.auth.getClaims();
  const user = datosSesion?.claims?.sub ? { id: datosSesion.claims.sub } : null;

  const path = request.nextUrl.pathname;
  const esRutaProtegida = path.startsWith(RUTAS_FUTBOLERO) || path.startsWith(RUTAS_ADMIN);

  if (esRutaProtegida && !user) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    // Con lo que venía en la dirección: un aviso de pago (?reserva=…) abre ese pago también después de entrar.
    url.search = "";
    url.searchParams.set("next", `${path}${request.nextUrl.search}`);
    return NextResponse.redirect(url);
  }

  if (user && (path.startsWith(RUTAS_FUTBOLERO) || path.startsWith(RUTAS_ADMIN))) {
    const { data: perfil } = await supabase
      .from("usuarios")
      .select("rol")
      .eq("id", user.id)
      .single();

    const rolEsperado = path.startsWith(RUTAS_ADMIN) ? "admin_cancha" : "futbolero";
    if (perfil && perfil.rol !== rolEsperado) {
      const url = request.nextUrl.clone();
      url.pathname = perfil.rol === "admin_cancha" ? "/admin" : "/futbolero";
      return NextResponse.redirect(url);
    }
  }

  if (!user) return response;
  // Las páginas leen el id verificado de este encabezado en vez de repetir la
  // consulta a Auth. Se arma la respuesta final con el pedido ya marcado y se
  // copian las cookies que haya refrescado Supabase.
  request.headers.set(ENCABEZADO_USUARIO, user.id);
  const final = NextResponse.next({ request });
  for (const cookie of response.cookies.getAll()) final.cookies.set(cookie);
  return final;
}
