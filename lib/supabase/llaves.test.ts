import { describe, expect, it } from "vitest";
import { elegirLlave, refDeLlave, refDeUrl } from "./llaves";

function jwt(payload: object) {
  const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
  return `${b64({ alg: "HS256", typ: "JWT" })}.${b64(payload)}.firma`;
}

const PROD_URL = "https://pjpfkqfkbqbpjxuulnea.supabase.co";
const STAGING_URL = "https://acbcakqdlsguhktzbqin.supabase.co";
const anonProd = jwt({ ref: "pjpfkqfkbqbpjxuulnea", role: "anon" });
const anonStaging = jwt({ ref: "acbcakqdlsguhktzbqin", role: "anon" });

describe("refDeUrl / refDeLlave", () => {
  it("sacan el proyecto de la URL y de la llave", () => {
    expect(refDeUrl(STAGING_URL)).toBe("acbcakqdlsguhktzbqin");
    expect(refDeLlave(anonStaging)).toBe("acbcakqdlsguhktzbqin");
  });

  it("devuelven undefined con valores que no se pueden leer", () => {
    expect(refDeUrl("no es url")).toBeUndefined();
    expect(refDeLlave("sb_publishable_abc")).toBeUndefined();
    expect(refDeLlave(undefined)).toBeUndefined();
  });
});

describe("elegirLlave", () => {
  it("producción nunca toma la llave de staging, aunque esté primera", () => {
    expect(elegirLlave(PROD_URL, [anonStaging, anonProd])).toBe(anonProd);
  });

  it("staging toma la llave de staging aunque la general sea de producción", () => {
    expect(elegirLlave(STAGING_URL, [anonStaging, anonProd])).toBe(anonStaging);
  });

  it("si ninguna coincide con el proyecto, usa la última, la de nombre estándar", () => {
    expect(elegirLlave(STAGING_URL, [undefined, anonProd])).toBe(anonProd);
  });

  it("llaves sin proyecto legible (formato nuevo de Supabase): usa la estándar", () => {
    expect(elegirLlave(PROD_URL, ["sb_publishable_x", "sb_publishable_y"])).toBe("sb_publishable_y");
  });

  it("ignora candidatas vacías", () => {
    expect(elegirLlave(STAGING_URL, ["", anonStaging])).toBe(anonStaging);
  });
});
