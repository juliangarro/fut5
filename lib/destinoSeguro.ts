/**
 * Rutas internas para redirigir después de entrar. Solo acepta `/algo`, para
 * que el parámetro `next` no sirva de redirección abierta hacia otro sitio
 * (`//evil.com`, `/\evil.com`, `https://...`, `@evil.com`).
 *
 * El navegador borra tabs y saltos de línea al leer una URL, así que
 * `/\t/evil.com` termina siendo `//evil.com`. Por eso se rechaza cualquier
 * carácter de control o barra invertida, y se confirma con el parser que la
 * ruta no cambia de origen.
 */
const BASE = "http://destino.invalid";

/** Solo rutas internas ("/algo"); cualquier otra cosa cae en `porDefecto`. */
export function rutaInterna(next: string | null, porDefecto: string): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || /[\u0000-\u001f\u007f\\]/.test(next)) return porDefecto;
  try {
    const url = new URL(next, BASE);
    if (url.origin !== BASE) return porDefecto;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return porDefecto;
  }
}

/** Adónde mandar a alguien después de entrar: `next` o el panel de su rol. */
export function destinoSeguro(next: string, rol: string | null | undefined): string {
  return rutaInterna(next, rol === "admin_cancha" ? "/admin" : "/futbolero");
}
