// Puro · REQ-11457 (hallazgo H-34 del libro único, se folia el 21-12 por el congelamiento).
// CANDADO PROVEEDOR del PO (17-12-2026 23:01 UTC: «revisa cada paso de proveedor antes de iniciar o retomar
// conversación… ya no sé cómo pedirlo»; y 23:00 UTC: Consulta Legal «debe ir desde primera versión»).
// REQ-12227 (23-12-2026): los 15 pasos de la hoja candado-proveedor.md; antes el workflow solo exigía los 8 primeros.
// Todo correo de Mila a un proveedor lleva, al final de su archivo, la sección «## Candado proveedor» con los 15 pasos
// y su evidencia. Si falta uno, no sale. La sección nunca se envía: separarCandado la quita del cuerpo.

export const PASOS_CANDADO = [
  "hilo completo leído (cuerpo y adjuntos; antes del primer correo, exploración inicial de todo el historial en las 3 cuentas)",
  "Archivo de proveedores: cada correo del hilo asentado desde el primero (resumen con fecha, remitente y Message-ID en expediente y bitácora, adjuntos en la bóveda) y cerrado lo que el tablero marca «antes de enviar»",
  "investigación del proveedor",
  "Consulta Legal desde la v1 (0 puntos abiertos, Word con control de cambios)",
  "idioma del hilo",
  "Mila desde comercial@ con firma y copia a Adri y Claudia",
  "responde lo último y lo pendiente de ambos lados",
  "antes-de-preguntar revisado; al enviar, asentado en expediente, bitácora, hoja de método, tablero, libro único y bóveda",
  "horario de oficina del proveedor",
  "verificado contra la realidad (repo, datos, portales, expediente)",
  "negociación según los criterios del PO",
  "escenario aplicado del libro de escenarios",
  "versión final = firma digital",
  "tablero y Archivo de proveedores al día",
  "lecciones leídas y aplicadas",
] as const;

const MARCA = /^##\s+Candado proveedor\s*$/im;

/** Quita la sección «## Candado proveedor» del texto del correo. */
// REQ-11457
export function separarCandado(texto: string): { cuerpo: string; candado: string | null } {
  const m = MARCA.exec(texto);
  if (!m) return { cuerpo: texto.trim(), candado: null };
  return { cuerpo: texto.slice(0, m.index).trim(), candado: texto.slice(m.index).trim() };
}

/** Devuelve los pasos que faltan («N. paso: motivo»). Vacío = puede salir. */
// REQ-11457
export function revisarCandadoProveedor(candado: string | null, o: { llevaAcuerdo: boolean; primerCorreo?: boolean }): string[] {
  const lineas = (candado ?? "").split("\n");
  return PASOS_CANDADO.flatMap((paso, i) => {
    const n = i + 1;
    const l = lineas.find((x) => new RegExp(`^\\s*${n}\\.\\s`).test(x));
    const nombre = `${n}. ${paso}`;
    if (!l) return [`${nombre}: falta`];
    const m = l.match(/^\s*\d+\.\s*(sí|si|no aplica|no)\s*[—–-]\s*(.*)$/i);
    if (!m) return [`${nombre}: sin «sí — evidencia»`];
    const estado = m[1].toLowerCase();
    const evidencia = m[2].trim();
    if (evidencia.length < 8) return [`${nombre}: sin evidencia`];
    if (estado === "no") return [`${nombre}: en «no»`];
    if (estado === "no aplica" && (n !== 4 || o.llevaAcuerdo)) return [`${nombre}: «no aplica» no vale aquí`];
    // PO 17-12 23:10 UTC: cada correo, enviado o recibido, se asienta con su resumen y Message-ID.
    if (n === 2 && !/message-id|<[^<>\s]+@[^<>\s]+>/i.test(evidencia)) return [`${nombre}: no cita los Message-ID asentados`];
    // PO 17-12 23:11 UTC: antes del primer correo, exploración inicial de todo el historial.
    if (n === 1 && o.primerCorreo && !/exploraci[oó]n\S*\.md/i.test(evidencia)) return [`${nombre}: falta el documento de exploración inicial (…/exploracion/<proveedor>.md)`];
    return [];
  });
}
