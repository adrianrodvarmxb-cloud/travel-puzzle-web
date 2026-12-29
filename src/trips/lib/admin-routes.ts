// REQ-12231: todo /admin es privado por omisión; solo la entrada y la contraseña son públicas.
const PUBLICAS = ['/admin/entrar', '/admin/contrasena'];

export function esRutaAdmin(pathname: string): boolean {
    if (PUBLICAS.some((r) => pathname.startsWith(r))) return false;
    return pathname === '/admin' || pathname.startsWith('/admin/') || pathname.startsWith('/dashboard');
}
