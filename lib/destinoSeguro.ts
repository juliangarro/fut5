/**
 * Adónde mandar a alguien después de entrar. Solo acepta rutas internas
 * (`/algo`), para que el parámetro `next` no sirva de redirección abierta
 * hacia otro sitio (`//evil.com`, `/\evil.com`, `https://...`).
 */
export function destinoSeguro(next: string, rol: string | null | undefined): string {
  if (next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\")) return next;
  return rol === "admin_cancha" ? "/admin" : "/futbolero";
}

/** Solo rutas internas ("/algo"); cualquier otra cosa cae en `porDefecto`. */
export function rutaInterna(next: string | null, porDefecto: string): string {
  if (next && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\")) return next;
  return porDefecto;
}
