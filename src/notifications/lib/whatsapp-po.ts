// REQ-11342 (PO 12-12-2026: «¿por qué Mila no me avisó de la venta?? ¿y de la cancelación??»). Como el panel de socios de
// Viator o GetYourGuide: cada venta, cobro, liberación, cancelación y reembolso que se le avisa al equipo por correo le llega
// también al PO por WhatsApp (puente de Mila → números del PO de RESUMEN_DESTINOS). Funciones puras.

const MAX = 900;

/** La tarjeta retenida ya tiene su propio aviso por WhatsApp con los datos para el proveedor (REQ-11252): no se duplica. */
// REQ-11342
export function vaPorWhatsAppPO(asunto: string): boolean {
  return !/^tarjeta retenida\b/i.test(asunto.trim());
}

/** Texto corto para WhatsApp: asunto en negritas y el cuerpo sin repetir el asunto ni líneas vacías de más. */
// REQ-11342
export function textoWhatsAppPO(asunto: string, texto: string): string {
  const a = asunto.replace(/\s+/g, " ").trim();
  const lineas = texto.replace(/\r/g, "").split("\n").map((l) => l.replace(/[ \t]+/g, " ").trim());
  while (lineas.length && (!lineas[0] || lineas[0] === a)) lineas.shift();
  const cuerpo = lineas.join("\n").replace(/\n{3,}/g, "\n\n").trim();
  const t = cuerpo ? `*${a}*\n${cuerpo}` : `*${a}*`;
  return t.length > MAX ? `${t.slice(0, MAX - 1).trimEnd()}…` : t;
}
