// Qué entrada del menú queda marcada para la ruta actual. La raíz ("/admin",
// "/futbolero/...") solo con coincidencia exacta; el resto también en sus
// subrutas. Los horarios de una cancha (/admin/canchas/<id>/slots/...) son
// "Horarios", no "Canchas".
export function entradaActiva(hrefs: string[], pathname: string, raiz: string, resto?: string): string | null {
  if (/^\/admin\/canchas\/[^/]+\/slots/.test(pathname) && hrefs.includes("/admin/horarios")) return "/admin/horarios";
  if (hrefs.includes(pathname)) return pathname;
  const candidatos = hrefs
    .filter((h) => h !== raiz && pathname.startsWith(`${h}/`))
    .sort((a, b) => b.length - a.length);
  if (candidatos[0]) return candidatos[0];
  // Subpáginas que no tienen pestaña propia caen en "Más" (barra del teléfono).
  if (resto && pathname.startsWith(`${raiz}/`)) return resto;
  return null;
}
