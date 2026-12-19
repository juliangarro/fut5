// Elige la llave de Supabase que corresponde a NEXT_PUBLIC_SUPABASE_URL.
//
// En Vercel, las llaves de staging viven con nombres propios
// (NEXT_staging_SUPABASE_ANON_KEY, SUPABASE_STAGING_SERVICE_ROLE_KEY) y su
// alcance puede incluir Production. Para que producción nunca use una llave
// de staging, se toma la llave cuyo proyecto (`ref` dentro del JWT) coincide
// con el de la URL. Si ninguna coincide, se usa la de nombre estándar, que se
// pasa última. Ver DECISIONS.md 2026-12-18 "Llaves de staging en Vercel".
//
// Sin dependencias: lo importan next.config.ts (build) y service-role.ts.

export function refDeUrl(url: string | undefined): string | undefined {
  if (!url) return undefined;
  try {
    return new URL(url).hostname.split(".")[0] || undefined;
  } catch {
    return undefined;
  }
}

export function refDeLlave(llave: string | undefined): string | undefined {
  const partes = llave?.split(".");
  if (!partes || partes.length !== 3) return undefined;
  try {
    const payload = JSON.parse(Buffer.from(partes[1], "base64url").toString("utf8"));
    return typeof payload?.ref === "string" ? payload.ref : undefined;
  } catch {
    return undefined;
  }
}

/** `candidatas` en orden de preferencia; la última es la de nombre estándar. */
export function elegirLlave(url: string | undefined, candidatas: (string | undefined)[]): string | undefined {
  const validas = candidatas.filter((c): c is string => !!c);
  const ref = refDeUrl(url);
  if (ref) {
    const coincide = validas.find((c) => refDeLlave(c) === ref);
    if (coincide) return coincide;
  }
  return validas[validas.length - 1];
}
