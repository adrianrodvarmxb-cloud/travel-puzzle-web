/**
 * REQ-11217: vigencia del token de LinkedIn (puro). El token del generador de LinkedIn dura 60 días y, sin ser socio
 * de LinkedIn, no se puede renovar solo: el PO lo vuelve a generar. La variable del repo LINKEDIN_TOKEN_FECHA
 * (AAAA-MM-DD, no es secreta) dice cuándo lo generó; desde el día 50 el issue «Redes del día» avisa.
 */
export const LINKEDIN_TOKEN_DIAS = 60;
export const LINKEDIN_AVISO_DESDE = 50;

// REQ-11217
export function avisoTokenLinkedin(fecha: string | undefined, hoy: Date): string | null {
  if (!fecha || !/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return null;
  const t = Date.parse(`${fecha}T00:00:00Z`);
  if (Number.isNaN(t)) return null;
  const dias = Math.floor((hoy.getTime() - t) / 86_400_000);
  if (dias < LINKEDIN_AVISO_DESDE) return null;
  const pasos = "Renuévalo con los pasos B5 de docs/redes/conexion.md.";
  const restan = LINKEDIN_TOKEN_DIAS - dias;
  return restan > 0
    ? `LinkedIn: el token vence en ${restan} días (lo generaste el ${fecha}). ${pasos}`
    : `LinkedIn: el token ya venció (lo generaste el ${fecha}). ${pasos}`;
}
