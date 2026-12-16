/** Solo las cuentas con rol ADMIN entran al gestor de viajes (gate B). */
export function isAdmin(session: { user?: { role?: string } | null } | null | undefined): boolean {
  return session?.user?.role === "ADMIN";
}

export type GoogleSignInDecision = "allow" | "create" | "deny";

/** REQ-1532: con cuentas de cliente apagadas, Google solo deja entrar a cuentas que ya existen (no crea nuevas). */
export function googleSignInDecision(o: { exists: boolean; accountsEnabled: boolean }): GoogleSignInDecision {
  if (o.exists) return "allow";
  return o.accountsEnabled ? "create" : "deny";
}

/** REQ-1533: la sesión dice ADMIN y la base lo confirma (quitar el rol surte efecto al momento). */
export async function isAdminFresh(
  session: { user?: { id?: string; role?: string } | null } | null | undefined,
  roleOf: (id: string) => Promise<string | null>,
): Promise<boolean> {
  const id = session?.user?.id;
  if (!isAdmin(session) || !id) return false;
  return (await roleOf(id)) === "ADMIN";
}

/**
 * REQ-11293 (revisión de seguridad 11-12-2026, OWASP A01 / CSRF): la sesión ADMIN solo vale si la petición viene del
 * propio sitio. Sin encabezado Origin (abrir una página del gestor) se permite; con Origin, su host tiene que ser
 * exactamente el de la petición (ni otro sitio, ni un subdominio, ni «null»). Complementa la cookie SameSite=Lax.
 */
// REQ-11293
export function origenDelGestor(origin: string | null, host: string | null): boolean {
  if (origin === null) return true;
  if (!host) return false;
  try {
    return new URL(origin).host === host.toLowerCase();
  } catch {
    return false;
  }
}
