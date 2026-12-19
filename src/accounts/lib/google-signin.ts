// REQ-11677: sin cliente OAuth de Google cargado, «Entrar con Google» manda a «Error 401: invalid_client» (client_id=undefined).
// Google se registra y se muestra solo cuando sus dos secretos existen; mientras, queda el enlace al correo.

/** REQ-11677: ¿están los dos secretos de Google? */
export function googleSignInConfigured(env: Record<string, string | undefined>): boolean {
  return Boolean(env.GOOGLE_CLIENT_ID?.trim() && env.GOOGLE_CLIENT_SECRET?.trim());
}

/** REQ-11677: ¿la lista de proveedores del servidor (`getProviders()`) incluye Google? */
export function googleOffered(providers: Record<string, unknown> | null | undefined): boolean {
  return Boolean(providers && 'google' in providers);
}
