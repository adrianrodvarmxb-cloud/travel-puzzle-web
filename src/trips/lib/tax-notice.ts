/**
 * REQ-11331 (decisión A del PO, 12-12-2026: aviso del IVA de hotel de Destino Colombia): si la «Información importante» de la
 * ficha trae una nota de impuestos (un renglón que empieza con «Impuestos» o «IVA»), esa nota va también en los correos de
 * confirmación al cliente. Regla genérica para todos los proveedores (REQ-10709), no un caso de uno. Puro.
 */
const TAX_LINE = /^\s*(impuestos?|iva|taxes?|vat)\b/i;

// REQ-11331
export function taxNotes(importantInfo: string | null | undefined): string[] {
  return (importantInfo ?? "").split(/\r?\n/).map((l) => l.trim()).filter((l) => l && TAX_LINE.test(l));
}
