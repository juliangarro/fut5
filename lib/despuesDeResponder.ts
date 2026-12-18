import "server-only";
import { after } from "next/server";

/**
 * Programa trabajo para después de responder (avisos, por ejemplo), sin
 * demorar ni hacer fallar la respuesta. Fuera de un request de Next (tests
 * unitarios) `after` lanza: ahí simplemente no se programa nada.
 */
export function despuesDeResponder(tarea: () => Promise<unknown>): void {
  try {
    after(tarea);
  } catch {
    // sin contexto de request
  }
}
