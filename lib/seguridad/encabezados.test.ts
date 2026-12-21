import { describe, expect, it } from "vitest";
import { encabezadosDeSeguridad, politicaDeContenido } from "./encabezados";

const SUPABASE = "https://acbcakqdlsguhktzbqin.supabase.co";

function directiva(csp: string, nombre: string): string[] {
  const parte = csp.split("; ").find((p) => p.startsWith(`${nombre} `) || p === nombre);
  return parte ? parte.split(" ").slice(1) : [];
}

describe("encabezadosDeSeguridad", () => {
  it("manda los encabezados que pedía el escaneo pasivo", () => {
    const claves = encabezadosDeSeguridad({ supabaseUrl: SUPABASE }).map((h) => h.key);
    expect(claves).toEqual(
      expect.arrayContaining([
        "Content-Security-Policy",
        "X-Frame-Options",
        "X-Content-Type-Options",
        "Referrer-Policy",
        "Permissions-Policy",
        "Strict-Transport-Security",
      ]),
    );
  });

  it("no deja que otro sitio enmarque la app", () => {
    const h = encabezadosDeSeguridad({ supabaseUrl: SUPABASE });
    expect(h.find((x) => x.key === "X-Frame-Options")?.value).toBe("DENY");
    expect(directiva(politicaDeContenido({ supabaseUrl: SUPABASE }), "frame-ancestors")).toEqual(["'none'"]);
  });
});

describe("politicaDeContenido", () => {
  it("permite imágenes y conexiones solo de la app y de su Supabase", () => {
    const csp = politicaDeContenido({ supabaseUrl: `${SUPABASE}/` });
    expect(directiva(csp, "img-src")).toContain(SUPABASE);
    expect(directiva(csp, "connect-src")).toEqual(["'self'", SUPABASE, "wss://acbcakqdlsguhktzbqin.supabase.co"]);
    expect(directiva(csp, "object-src")).toEqual(["'none'"]);
    expect(directiva(csp, "form-action")).toEqual(["'self'"]);
    expect(csp).not.toContain("vercel.live");
    expect(csp).not.toContain("'unsafe-eval'");
  });

  it("solo abre el toolbar de Vercel en previews y eval en desarrollo", () => {
    expect(directiva(politicaDeContenido({ preview: true }), "script-src")).toContain("https://vercel.live");
    expect(directiva(politicaDeContenido({ desarrollo: true }), "script-src")).toContain("'unsafe-eval'");
  });

  it("ignora una URL de Supabase inválida en vez de romper la política", () => {
    const csp = politicaDeContenido({ supabaseUrl: "no es una url" });
    expect(directiva(csp, "connect-src")).toEqual(["'self'"]);
  });
});
