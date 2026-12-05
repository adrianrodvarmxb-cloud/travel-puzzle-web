/**
 * REQ-11024 (auditoría 4-12-2026, H24): Bearer de cron y comandos con comparación de tiempo constante.
 * Sin largo mínimo (a diferencia de REQ-152): PROVEEDORES_COMANDO_SECRET lo carga el PO y su largo no se conoce.
 */
// REQ-11024
export function cronAutorizado(header: string | null | undefined, secreto: string | undefined): boolean {
  if (!secreto || !header?.startsWith("Bearer ")) return false;
  const dado = header.slice(7);
  if (dado.length !== secreto.length) return false;
  let d = 0;
  for (let i = 0; i < dado.length; i++) d |= dado.charCodeAt(i) ^ secreto.charCodeAt(i);
  return d === 0;
}
