/**
 * REQ-11532: base de un simulador del staging de la prueba de carga. Solo se acepta http a 127.0.0.1 o localhost (en la
 * misma máquina); cualquier otra base se ignora y queda `defecto`, para que llaves y credenciales nunca salgan a otro
 * host. Producción no define estas variables.
 */
export function baseLocal(base: string | undefined, defecto: string): string {
  const m = /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?(\/[^?#]*)?$/.exec(base?.trim() ?? "");
  return m ? m[0].replace(/\/+$/, "") : defecto;
}
