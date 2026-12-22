// Qué entrada del menú queda marcada para la ruta actual. La raíz ("/admin",
// "/futbolero/...") solo con coincidencia exacta; el resto también en sus
// subrutas. La lista de reservas del dueño se abre desde la Agenda.
export function entradaActiva(hrefs: string[], pathname: string, raiz: string, resto?: string): string | null {
  if (pathname === "/admin/reservas" && hrefs.includes("/admin/agenda")) return "/admin/agenda";
  if (hrefs.includes(pathname)) return pathname;
  const candidatos = hrefs
    .filter((h) => h !== raiz && pathname.startsWith(`${h}/`))
    .sort((a, b) => b.length - a.length);
  if (candidatos[0]) return candidatos[0];
  // Subpáginas que no tienen pestaña propia caen en "Más" (barra del teléfono).
  if (resto && pathname.startsWith(`${raiz}/`)) return resto;
  return null;
}

/**
 * Pantallas del jugador que no tienen pestaña propia y se abren desde otra:
 * Amigos y Mis equipos se entran desde Perfil, igual que el perfil de otro
 * jugador. Sin esto, en esas pantallas ninguna pestaña quedaba marcada.
 */
export const ALIAS_FUTBOLERO: Record<string, string> = {
  "/futbolero/amigos": "/futbolero/perfil",
  "/futbolero/equipos": "/futbolero/perfil",
  "/futbolero/jugadores": "/futbolero/perfil",
};

/** Cambia la ruta por la de su pestaña si está en `alias` (ella o una subruta). */
export function rutaParaPestaña(pathname: string, alias: Record<string, string>): string {
  for (const [prefijo, destino] of Object.entries(alias)) {
    if (pathname === prefijo || pathname.startsWith(`${prefijo}/`)) return destino;
  }
  return pathname;
}
