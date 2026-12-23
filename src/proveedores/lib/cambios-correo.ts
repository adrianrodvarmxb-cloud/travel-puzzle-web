// Puro · REQ-10680 (plan REQ-10886, PR 4; PO 15-11-2026: «envía correo de aplicación con el detalle de cada cambio también
// al proveedor, eso ayudaría a identificar algún error de lectura»). Lleva solo los netos del propio proveedor como quedaron
// leídos; nunca el margen ni el precio de la página. Sale como borrador, con el sí del PO.
import type { DatosAviso } from "./cambios-regla";
import type { Concepto } from "./tarifas";

type Fila = Pick<DatosAviso, "producto" | "concepto" | "nombre" | "netoAntes" | "netoNuevo" | "moneda" | "desde"> & { proveedorId: string; origen: string };
const ETIQUETA: Record<"es" | "en", Record<Concepto, string>> = {
  es: { adulto: "adulto", nino: "niño", infante: "infante", temporada: "temporada", extra: "suplemento" },
  en: { adulto: "adult", nino: "child", infante: "infant", temporada: "season", extra: "supplement" },
};

// REQ-10680
export function cuerpoAplicacion(idioma: "es" | "en", filas: Omit<Fila, "proveedorId" | "origen">[], contacto?: string): string {
  const en = idioma === "en";
  const n = (x: number | null, m: string | null) => `${(x ?? 0).toLocaleString("en-US", { maximumFractionDigits: 2 })} ${m ?? ""}`.trim();
  const dia = (d: string | null) => new Date(`${d}T00:00:00Z`).toLocaleDateString(en ? "en-US" : "es-MX", { dateStyle: "long", timeZone: "UTC" });
  const lineas = filas.map((f) => {
    const que = `${f.producto}, ${ETIQUETA[idioma][f.concepto!]}${f.nombre ? ` ${f.nombre}` : ""}`;
    return en ? `- ${que}: from ${n(f.netoAntes, f.moneda)} to ${n(f.netoNuevo, f.moneda)}, from ${dia(f.desde)}`
      : `- ${que}: de ${n(f.netoAntes, f.moneda)} a ${n(f.netoNuevo, f.moneda)}, desde el ${dia(f.desde)}`;
  }).join("\n");
  return en
    ? `Hello${contacto ? ` ${contacto}` : ""},\n\nThank you for sending us your new rates. This is how we have recorded them:\n\n${lineas}\n\nIf anything does not match what you sent, please reply to this email and we will correct it.\n\nKind regards,`
    : `Hola${contacto ? `, ${contacto}` : ""}:\n\nGracias por enviarnos sus nuevas tarifas. Así quedaron registradas:\n\n${lineas}\n\nSi algo no coincide con lo que nos enviaron, respondan a este correo y lo corregimos.\n\nSaludos,`;
}

// REQ-10680
export function gruposDeCorreo<T extends Fila>(filas: T[]): { proveedorId: string; mensajeId: string | undefined; filas: T[] }[] {
  const g = new Map<string, { proveedorId: string; mensajeId: string | undefined; filas: T[] }>();
  for (const f of filas) {
    const id = (JSON.parse(f.origen) as { fuente?: { mensajeId?: string } }).fuente?.mensajeId;
    const k = `${f.proveedorId}|${id ?? ""}`;
    if (!g.has(k)) g.set(k, { proveedorId: f.proveedorId, mensajeId: id, filas: [] });
    g.get(k)!.filas.push(f);
  }
  return [...g.values()];
}
