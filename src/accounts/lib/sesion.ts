// REQ-12489 (F52): la sesión del equipo (los únicos con contraseña, REQ-1592) lleva la huella de la contraseña
// guardada; al cambiarla, las sesiones anteriores dejan de valer. Sin columna nueva ni migración.
import { passwordFingerprint } from "@/trips/lib/password-link";

export async function sesionVigente<T extends Record<string, unknown>>(
  token: T, alEntrar: boolean, leerHash: (id: string) => Promise<string | null>,
): Promise<T | null> {
  if (token.role !== "ADMIN") return token;
  let huella: string;
  try { huella = await passwordFingerprint(await leerHash(String(token.id))); }
  catch (e) { console.error("[sesion] no se pudo comprobar:", (e as Error).message); return null; } // sin poder comprobar, no pasa
  if (alEntrar) return { ...token, pv: huella };
  return token.pv === huella ? token : null;
}
