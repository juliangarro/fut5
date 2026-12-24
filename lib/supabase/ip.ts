import { isIP } from "node:net";

/** La IP de quien hace el pedido. Vercel pisa `x-forwarded-for`, así que el cliente no la puede inventar. */
export function ipDeLaPersona(headers: Pick<Headers, "get">): string | null {
  const primera = headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "";
  return isIP(primera) ? primera : null;
}
