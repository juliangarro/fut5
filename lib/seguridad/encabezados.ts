// Encabezados de seguridad HTTP para todas las rutas (next.config.ts).
// Hallazgos del escaneo pasivo OWASP ZAP y de la revisión de seguridad del
// 20 dic 2026: la app no mandaba CSP, anti-clickjacking ni nosniff.
//
// La CSP corta lo que no rompe nada: framing ajeno, plugins, <base> y
// formularios hacia otros dominios, y limita imágenes y conexiones a la app y
// a su proyecto de Supabase. script-src y style-src quedan con
// 'unsafe-inline' porque Next inyecta scripts y estilos en línea; quitarlo
// exige nonces y renderizado dinámico en todas las páginas (pendiente).

type Opciones = {
  supabaseUrl?: string;
  desarrollo?: boolean;
  preview?: boolean;
};

function origen(url?: string): string | null {
  if (!url) return null;
  try {
    return new URL(url).origin;
  } catch {
    return null;
  }
}

export function politicaDeContenido({ supabaseUrl, desarrollo = false, preview = false }: Opciones): string {
  const supabase = origen(supabaseUrl);
  const supabaseWs = supabase ? supabase.replace(/^http/, "ws") : null;
  // El toolbar de Vercel solo existe en los previews.
  const vercelLive = preview ? ["https://vercel.live"] : [];

  const directivas: Record<string, string[]> = {
    "default-src": ["'self'"],
    "script-src": ["'self'", "'unsafe-inline'", ...(desarrollo ? ["'unsafe-eval'"] : []), ...vercelLive],
    "style-src": ["'self'", "'unsafe-inline'", ...vercelLive],
    "img-src": ["'self'", "data:", "blob:", ...(supabase ? [supabase] : []), ...vercelLive, ...(preview ? ["https://vercel.com"] : [])],
    "font-src": ["'self'", "data:", ...vercelLive, ...(preview ? ["https://assets.vercel.com"] : [])],
    "connect-src": ["'self'", ...(supabase ? [supabase] : []), ...(supabaseWs ? [supabaseWs] : []), ...vercelLive, ...(desarrollo ? ["ws:"] : [])],
    "frame-src": vercelLive.length ? vercelLive : ["'none'"],
    "worker-src": ["'self'", "blob:"],
    "manifest-src": ["'self'"],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
    "frame-ancestors": ["'none'"],
  };

  const partes = Object.entries(directivas).map(([nombre, valores]) => `${nombre} ${valores.join(" ")}`);
  if (!desarrollo) partes.push("upgrade-insecure-requests");
  return partes.join("; ");
}

export function encabezadosDeSeguridad(opciones: Opciones): { key: string; value: string }[] {
  return [
    { key: "Content-Security-Policy", value: politicaDeContenido(opciones) },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()" },
    { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
    { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  ];
}
