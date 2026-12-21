// Qué animación lleva un paso entre pantallas (View Transitions).
//   - nav-adelante: se entra a algo (una cancha, una reserva, un cliente).
//   - nav-atras: se vuelve al nivel de arriba.
//   - nav-lateral: se cambia de pestaña o de sección, sin profundidad.
//   - nav-hoja: el detalle de la cancha abre o cierra la hoja de pago; el
//     fondo no se mueve, solo sube o baja la hoja.
// Las rutas sin cambio de pantalla (solo cambia ?query) no animan.
export type TipoTransicion = "nav-adelante" | "nav-atras" | "nav-lateral" | "nav-hoja";

/** Pestañas de la barra inferior: moverse entre ellas es lateral. */
export const PESTAÑAS = new Set([
  "/futbolero/canchas",
  "/futbolero/reservas",
  "/futbolero/avisos",
  "/futbolero/perfil",
  "/admin",
  "/admin/validaciones",
  "/admin/horarios",
  "/admin/mas",
]);

const HOJA = /^\/futbolero\/canchas\/[^/]+(\/reservar\/.*)?$/;

/** Ruta sin query, hash ni barra final. `null` si es otro sitio. */
export function rutaDe(href: string): string | null {
  if (/^[a-z][a-z0-9+.-]*:/i.test(href) || href.startsWith("//")) return null;
  const ruta = href.split(/[?#]/)[0];
  if (!ruta.startsWith("/")) return null;
  return ruta.length > 1 ? ruta.replace(/\/+$/, "") : ruta;
}

const profundidad = (ruta: string) => ruta.split("/").filter(Boolean).length;

export function tipoDeTransicion(desde: string, href: string): TipoTransicion | null {
  const origen = rutaDe(desde);
  const destino = rutaDe(href);
  if (!origen || !destino || origen === destino) return null;

  if (HOJA.test(origen) && HOJA.test(destino) && origen.split("/")[3] === destino.split("/")[3]) return "nav-hoja";

  const origenPestaña = PESTAÑAS.has(origen);
  const destinoPestaña = PESTAÑAS.has(destino);
  if (origenPestaña && destinoPestaña) return "nav-lateral";
  if (destinoPestaña) return "nav-atras";
  if (origenPestaña) return "nav-adelante";

  const diferencia = profundidad(destino) - profundidad(origen);
  if (diferencia > 0) return "nav-adelante";
  if (diferencia < 0) return "nav-atras";
  return "nav-lateral";
}
