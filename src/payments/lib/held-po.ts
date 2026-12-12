/**
 * REQ-11252 · Aviso al PO por WhatsApp (y correo, REQ-11234) cuando se retiene una tarjeta. Decisión del PO (11-12-2026,
 * tarjeta «Seguir reteniendo + aviso a ti»): mientras no exista la solicitud automática al proveedor (REQ-11153), cada
 * retención le llega con los datos listos para pedírsela al proveedor. Puro: sin I/O, sin `Date.now()`.
 */
import { formatMXN } from "./email";
import { HOLD_EXPIRY_DAYS } from "./hold-notices";

export interface HeldPOInput {
  ref: string;
  tripTitle: string;
  tripCode?: string;
  centavos: number;
  heldAt: Date;
  /** Proveedor (Agency del viaje); sin agencia, el viaje es de Travel Puzzle. */
  proveedor?: { nombre: string; email?: string | null } | null;
  date?: string;
  time?: string;
  optionName?: string | null;
  adults?: number;
  children?: number;
  infants?: number;
  childAges?: number[];
  cliente?: string;
  hotel?: string;
  comments?: string;
  adminUrl: string;
}

const personas = (i: HeldPOInput) => {
  const partes = [`${i.adults ?? 0} adulto${i.adults === 1 ? "" : "s"}`];
  if (i.children) partes.push(`${i.children} menor${i.children === 1 ? "" : "es"}${i.childAges?.length ? ` (${i.childAges.join(", ")} años)` : ""}`);
  if (i.infants) partes.push(`${i.infants} infante${i.infants === 1 ? "" : "s"}`);
  return partes.join(", ");
};

/** Fecha límite de la retención (día 7), en hora de CDMX y con idioma fijo (render determinista, INC-001). */
export function limiteRetencion(heldAt: Date): string {
  const limite = new Date(heldAt.getTime() + HOLD_EXPIRY_DAYS * 86_400_000);
  return limite.toLocaleDateString("es-MX", { timeZone: "America/Mexico_City", weekday: "long", day: "numeric", month: "long" });
}

// REQ-11252
export function buildHeldPOAviso(i: HeldPOInput): { asunto: string; texto: string } {
  const asunto = `Tarjeta retenida ${i.ref}: pídela al proveedor`;
  const prov = i.proveedor?.nombre ? `${i.proveedor.nombre}${i.proveedor.email ? ` (${i.proveedor.email})` : ""}` : "sin proveedor ligado (revisar en el panel)";
  const fecha = [i.date, i.time].filter(Boolean).join(" · ");
  const lineas = [
    `Tarjeta retenida · ${i.ref}`,
    "",
    `Viaje: ${i.tripTitle}${i.tripCode ? ` (${i.tripCode})` : ""}`,
    ...(i.optionName ? [`Opción: ${i.optionName}`] : []),
    `Proveedor: ${prov}`,
    ...(fecha ? [`Fecha: ${fecha}`] : []),
    `Personas: ${personas(i)}`,
    ...(i.cliente ? [`Cliente: ${i.cliente}`] : []),
    ...(i.hotel ? [`Hotel: ${i.hotel}`] : []),
    ...(i.comments ? [`Comentarios: ${i.comments}`] : []),
    `Retenido: ${formatMXN(i.centavos)}`,
    "",
    `Pídesela al proveedor. Si confirma, cobra desde el panel; si no hay lugar, libérala. Si nadie hace nada, se libera sola el ${limiteRetencion(i.heldAt)}.`,
    `Panel: ${i.adminUrl}`,
  ];
  return { asunto, texto: lineas.join("\n") };
}
