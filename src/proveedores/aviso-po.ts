// I/O · REQ-11234 (PO, 11-12-2026): cada aviso al PO sale por WhatsApp a todos sus números (puente de Mila) y además por
// correo a adrianrodvar@ con copia a Claudia. Un canal que falla no detiene a los demás; solo falla si fallan todos.
export interface DepsAvisoPO {
  numeros: string[];
  /** POST al puente de Mila; sin puente configurado, undefined. */
  whatsapp?: (numero: string, texto: string) => Promise<void>;
  correo: (asunto: string, texto: string) => Promise<void>;
  log?: (m: string) => void;
}

export async function avisarAlPO(asunto: string, texto: string, d: DepsAvisoPO): Promise<{ whatsapp: number; correo: boolean }> {
  const wa = d.whatsapp ? await Promise.allSettled(d.numeros.map((n) => d.whatsapp!(n, texto))) : [];
  const okWa = wa.filter((r) => r.status === "fulfilled").length;
  if (wa.length > okWa) d.log?.(`[aviso-po] WhatsApp: ${wa.length - okWa} de ${wa.length} números fallaron`);
  const correo = await d.correo(asunto, texto).then(() => true, (e) => { d.log?.(`[aviso-po] correo: ${(e as Error).message}`); return false; });
  if (!okWa && !correo) throw new Error("el aviso al PO no salió por ningún canal");
  return { whatsapp: okWa, correo };
}
