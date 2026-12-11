// I/O · baja en un clic de las recomendaciones por correo (REQ-11203). Recibe el repositorio por parámetro.
import { isUnsubscribeToken } from "./lib/consent";

export interface UnsubscribeDeps {
  repo: { optOut(token: string, now: string): Promise<boolean> };
  now: string;
  log?: (m: string) => void;
}

/** "ok" si el token existe (aunque ya estuviera dado de baja), "unknown" si no, "failed" si la base falla. Nunca lanza. */
// REQ-11203
export async function unsubscribe(token: unknown, deps: UnsubscribeDeps): Promise<"ok" | "unknown" | "failed"> {
  if (!isUnsubscribeToken(token)) return "unknown";
  try {
    return (await deps.repo.optOut(token, deps.now)) ? "ok" : "unknown";
  } catch (e) {
    deps.log?.(`[marketing] no se registró la baja: ${(e as Error).message}`);
    return "failed";
  }
}
