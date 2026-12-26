// Puro · REQ-12263: /viajes/gracias solo muestra datos de un folio al navegador que hizo la solicitud (un folio se puede adivinar).
import { firmaViaje } from "@/cart/lib/enlace-viaje";
import { linkSecret } from "@/ops/lib/purpose-key";
import { igualesTiempoConstante } from "@/reservas-proveedor/lib/token";

export const nombreCookieFolio = (folio: string) => `tp_folio_${folio}`;

/** Valor de `Set-Cookie` para el folio recién creado; null sin llave (la página queda genérica). */
export async function cookieDeFolio(env: Record<string, string | undefined>, folio: string): Promise<string | null> {
  const llave = linkSecret(env, "folio-cliente");
  return llave ? `${nombreCookieFolio(folio)}=${await firmaViaje(llave, folio)}; Path=/; Max-Age=604800; HttpOnly; Secure; SameSite=Lax` : null;
}

export async function folioPropio(env: Record<string, string | undefined>, folio: string, valor: string | undefined): Promise<boolean> {
  const llave = linkSecret(env, "folio-cliente");
  return !!llave && !!valor && igualesTiempoConstante(await firmaViaje(llave, folio), valor);
}

export async function conCookieDeFolio<R extends Response>(res: R, env: Record<string, string | undefined>, folio: string): Promise<R> {
  const c = await cookieDeFolio(env, folio);
  if (c) res.headers.append("Set-Cookie", c);
  return res;
}
