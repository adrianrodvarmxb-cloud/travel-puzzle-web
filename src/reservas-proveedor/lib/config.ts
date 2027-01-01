// Puro · REQ-11253 (plan REQ-11153, PR 1): config de reserva bajo solicitud por proveedor.
// Un proveedor nuevo = una fila de config, no código (OCP). Sin config válida no se le solicita nada.
// Nunca guarda netos, comisiones ni cuentas (el repo es público).
import { z } from "zod";
import { ZONA_MX } from "@/proveedores/lib/horario";
import { permite, type Capacidad } from "@/proveedores/lib/publicacion";

/** Datos que un convenio puede pedir para reservar (las etiquetas por idioma viven en solicitud.ts). */
export const DATOS_RESERVA = [
  "nombres", "pasaporte", "documento", "fechas", "vuelos", "dieta", "necesidades", "habitaciones", "regimen", "recogida", "contacto",
] as const;
export type DatoReserva = (typeof DATOS_RESERVA)[number];

export const MODOS_RESERVA = ["apagado", "aprobacion", "directo"] as const;
export type ModoReserva = (typeof MODOS_RESERVA)[number];

/** REQ-11290: tú o usted, como Adri le habla a ese proveedor. */
export const TRATOS = ["tu", "usted"] as const;
export type Trato = (typeof TRATOS)[number];

const correo = z.string().trim().toLowerCase().email().max(254);

/**
 * REQ-11303 (regla del PO, 11-12-2026): de dónde sale la config de reserva de cada proveedor, por jerarquía:
 * 1) convenio firmado; 2) mientras se firma, lo acordado por escrito en el hilo de correo; 3) sus términos y condiciones.
 * Un borrador de convenio sin firmar no es fuente (salvo que el proveedor lo aceptara por escrito: entonces es correo_acordado).
 */
export const TIPOS_FUENTE = ["convenio_firmado", "correo_acordado", "terminos", "borrador"] as const;
export type TipoFuente = (typeof TIPOS_FUENTE)[number];
const texto = (max: number) => z.string().trim().min(3).max(max);

// REQ-11303
export const FuenteReservaSchema = z.object({
  tipo: z.enum(TIPOS_FUENTE),
  /** Archivo + cláusula, «correo de <remitente> del <fecha>» o URL de los T&C. */
  referencia: texto(600),
  fecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  /** Canal que la fuente autoriza para pedir reservas. */
  canal: z.enum(["correo", "portal", "api"]),
  /** Buzones que la fuente autoriza para pedir reservas (para y grupos). */
  correos: z.array(correo).default([]),
  /** Campos de la config que la fuente no respalda (se le preguntan al proveedor). */
  sinFuente: z.array(z.string().trim().min(1).max(60)).default([]),
});
export type FuenteReserva = z.output<typeof FuenteReservaSchema>;

/** REQ-11303: términos de la fuente, en texto corto. Sin netos, comisiones ni cuentas (el repo es público). */
export const TerminosReservaSchema = z.object({
  cancelacion: texto(400), cambios: texto(400), pago: texto(400),
  /**
   * REQ-11351: los tramos de cancelación del convenio en forma que se puede evaluar (mismo modelo que la ficha, REQ-040):
   * si existen, Mila decide con estos antes que con Trip.cancellation. Opcional: mientras no se carguen, solo el texto.
   */
  politica: z.object({
    type: z.enum(["standard", "custom", "none"]),
    tiers: z.array(z.object({ daysBefore: z.number().min(0).max(400), refundPct: z.number().min(0).max(100) })).max(12).default([]),
  }).optional(),
});
export type TerminosReserva = z.output<typeof TerminosReservaSchema>;

// REQ-11253
export const ConfigReservaSchema = z
  .object({
    proveedorId: z.string().trim().min(1),
    canalReserva: z.enum(["correo", "portal", "api"]),
    correoReservas: correo.nullable().default(null),
    /** Buzón para grupos grandes (Destino Colombia: grupos2@ desde 21 personas). */
    correoGrupos: z.object({ desde: z.number().int().min(2), correo }).nullable().default(null),
    copiasReservas: z.array(correo).default([]),
    datosObligatorios: z.array(z.enum(DATOS_RESERVA)).default([]),
    /** Plazo del convenio en horas; null = 24 h (gate A). */
    plazoHoras: z.number().int().min(1).max(168).nullable().default(null),
    idioma: z.enum(["es", "en"]).default("es"),
    zonaHoraria: z.string().trim().min(1).default(ZONA_MX),
    reservaModo: z.enum(MODOS_RESERVA).default("apagado"),
    aprobadasPrevias: z.number().int().min(0).default(0),
    cobroAuto: z.boolean().default(false),
    /** REQ-11290: a quién se saluda y cómo, según el método de Adri con ese proveedor (sección 3 «Formatos»). */
    contactoReservas: z.string().trim().min(1).max(120).nullable().default(null),
    /** Saludo exacto («Estimada Amandine:», «Dear Priya,»); null = el genérico formal de su idioma. */
    saludo: z.string().trim().min(2).max(160).nullable().default(null),
    trato: z.enum(TRATOS).default("usted"),
    /** REQ-11303: fuente que respalda esta config y términos de cancelación, cambios y pago según esa fuente. */
    fuente: FuenteReservaSchema.nullable().default(null),
    terminos: TerminosReservaSchema.nullable().default(null),
    /**
     * REQ-11377: teléfono de emergencias 24 h del operador para el viajero (voucher y recordatorios), tomado SOLO del
     * expediente del proveedor, con la fuente. null si no consta o si el expediente lo marca de uso interno. Sin columna
     * en D1: vive en la config inicial (emergenciaDe en config-inicial.ts).
     * REQ-11191: `oficina` = teléfono de oficina del operador, si su fuente lo da aparte del de emergencias (Fantástica China).
     */
    emergencia: z.object({
      telefono: z.string().trim().regex(/^\+\d[\d ]{6,20}$/), fuente: texto(300),
      oficina: z.string().trim().regex(/^\+\d[\d ]{6,20}$/).optional(),
      sinWhatsapp: z.boolean().optional(), // REQ-12519: el chat del viajero va por correo
    }).nullable().default(null),
    /** REQ-11872: el teléfono de emergencias 24 h lo da el operador en cada confirmación; el formulario lo pide. Sin columna en D1. */
    emergenciaAlConfirmar: z.boolean().default(false),
    /**
     * REQ-11665, REQ-11666: días antes de la llegada en que se recuerda al PO el pago al operador (el agente nunca paga) y
     * en que se le pide al operador el guía en destino, con su fuente. Sin columna en D1: vive en la config inicial.
     */
    antesDelViaje: z.object({
      pagoDias: z.number().int().min(0).max(120).optional(), guiaDias: z.number().int().min(0).max(60).optional(), fuente: texto(400),
    }).nullable().default(null),
  })
  .superRefine((c, ctx) => {
    if (c.canalReserva === "correo" && !c.correoReservas) ctx.addIssue({ code: "custom", path: ["correoReservas"], message: "canal correo sin correo de reservas" });
  });
export type ConfigReserva = z.output<typeof ConfigReservaSchema>;

/** Campos que definen el canal: si la fuente no los respalda, no se pide nada. */
const CAMPOS_DE_CANAL = ["canalReserva", "correoReservas", "correoGrupos"];

/**
 * REQ-11303 (aplica a todos los proveedores, REQ-10709): la config solo vale si una fuente la respalda y el canal es el
 * que esa fuente autoriza. Devuelve el motivo si no vale; null si vale. Sin fuente, con borrador, con canal distinto
 * o con un buzón que la fuente no autoriza → no se solicita la reserva (queda solo el aviso al PO).
 */
export function motivoConfigInvalida(c: Pick<ConfigReserva, "canalReserva" | "correoReservas" | "correoGrupos" | "fuente">): string | null {
  const f = c.fuente;
  if (!f) return "sin fuente (convenio firmado, correo acordado o términos del proveedor)";
  if (f.tipo === "borrador") return "la fuente es un borrador de convenio sin firmar ni aceptado por escrito";
  if (f.canal !== c.canalReserva) return `canal ${c.canalReserva} distinto al autorizado por la fuente (${f.canal})`;
  const sin = f.sinFuente.find((x) => CAMPOS_DE_CANAL.includes(x));
  if (sin) return `${sin} sin fuente`;
  if (c.canalReserva === "correo") {
    if (!c.correoReservas || !f.correos.includes(c.correoReservas)) return "correo de reservas no autorizado por la fuente";
    if (c.correoGrupos && !f.correos.includes(c.correoGrupos.correo)) return "buzón de grupos no autorizado por la fuente";
  }
  return null;
}

const json = (v: unknown, def: unknown) => {
  if (typeof v !== "string") return v ?? def;
  try { return JSON.parse(v); } catch { return Symbol("json-invalido"); }
};

/**
 * REQ-11253: lee la fila de "Proveedor" (columnas de la migración 0041, JSON en texto, 0/1 en enteros)
 * y la valida. Una fila mala, o sin fuente válida (REQ-11303), devuelve null: no se solicita nada a ese proveedor.
 */
export function leerConfigReserva(
  fila: Record<string, unknown> | null | undefined,
  // REQ-11438: candado de publicación (REQ-10625). Por parámetro para probar la mecánica con un proveedor de prueba.
  candado: (proveedorId: string, capacidad: Capacidad) => boolean = permite,
): ConfigReserva | null {
  if (!fila || !fila.canalReserva) return null;
  const r = ConfigReservaSchema.safeParse({
    proveedorId: fila.proveedorId ?? fila.id,
    canalReserva: fila.canalReserva,
    correoReservas: fila.correoReservas ?? null,
    correoGrupos: json(fila.correoGrupos, null),
    copiasReservas: json(fila.copiasReservas, []),
    datosObligatorios: json(fila.datosObligatorios, []),
    plazoHoras: fila.plazoHoras ?? null,
    idioma: fila.idioma ?? undefined,
    zonaHoraria: fila.zonaHoraria ?? undefined,
    reservaModo: fila.reservaModo ?? undefined,
    aprobadasPrevias: fila.aprobadasPrevias ?? undefined,
    cobroAuto: fila.cobroAuto === undefined ? undefined : fila.cobroAuto === true || fila.cobroAuto === 1,
    contactoReservas: fila.contactoReservas ?? null, // REQ-11290
    saludo: fila.saludo ?? null,
    trato: fila.trato ?? undefined,
    fuente: json(fila.fuenteReserva ?? fila.fuente, null), // REQ-11303
    terminos: json(fila.terminosReserva ?? fila.terminos, null),
  });
  if (!r.success) return null;
  if (motivoConfigInvalida(r.data)) return null; // REQ-11303: sin fuente válida, la config es inválida
  return conCandado(r.data, candado);
}

/**
 * REQ-11438 (decisión 48, REQ-10625): aunque la fila de D1 diga otra cosa (alguien la encendió por error), sin permiso
 * de «reservar» el proveedor queda en 'apagado' y sin permiso de «cobrar» no hay cobro automático.
 */
// REQ-11438
export function conCandado(c: ConfigReserva, candado: (proveedorId: string, capacidad: Capacidad) => boolean = permite): ConfigReserva {
  const reservar = candado(c.proveedorId, "reservar");
  const cobrar = reservar && candado(c.proveedorId, "cobrar");
  if (reservar && (cobrar || !c.cobroAuto)) return c;
  return { ...c, reservaModo: reservar ? c.reservaModo : "apagado", cobroAuto: cobrar ? c.cobroAuto : false };
}

// REQ-11253: solo se pide por correo a un proveedor con config válida, canal correo y modo encendido.
export function puedeSolicitarPorCorreo(c: ConfigReserva | null): c is ConfigReserva {
  return !!c && c.canalReserva === "correo" && c.reservaModo !== "apagado" && !!c.correoReservas && !motivoConfigInvalida(c); // REQ-11303
}

// REQ-11253: a quién va la solicitud según el tamaño del grupo.
export function destinatariosReserva(c: ConfigReserva, personas: number): { para: string[]; cc: string[] } {
  const grupo = c.correoGrupos && personas >= c.correoGrupos.desde ? c.correoGrupos.correo : null;
  const para = [grupo ?? c.correoReservas].filter((x): x is string => !!x);
  return { para, cc: c.copiasReservas.filter((x) => !para.includes(x)) };
}

/**
 * REQ-11351, REQ-11352: lee la fila de "Proveedor" sin perder el motivo. `config` es la config válida (o null) y `motivo`
 * dice por qué no vale (sin fila, sin canal, sin fuente, fuente que no autoriza el buzón…): con él se avisa al PO en vez de
 * escribirle al proveedor por un canal no autorizado. `terminos`: los del convenio (o lo acordado por escrito, o sus T&C),
 * aunque el canal todavía no esté autorizado (Exotic): la política es del proveedor, el buzón es otra cosa. Un borrador sin
 * firmar no es fuente: sin términos.
 */
export function diagnosticoConfigReserva(fila: Record<string, unknown> | null | undefined): { config: ConfigReserva | null; motivo: string | null; terminos: TerminosReserva | null } {
  if (!fila) return { config: null, motivo: "el proveedor no está ligado a la ficha (Proveedor.agencyId)", terminos: null };
  const fuente = FuenteReservaSchema.safeParse(json(fila.fuenteReserva ?? fila.fuente, null));
  const t = TerminosReservaSchema.safeParse(json(fila.terminosReserva ?? fila.terminos, null));
  const terminos = fuente.success && fuente.data.tipo !== "borrador" && t.success ? t.data : null;
  if (!fila.canalReserva) return { config: null, motivo: "el proveedor no tiene canal de reservas configurado", terminos };
  const config = leerConfigReserva(fila);
  if (config) return { config, motivo: null, terminos };
  const r = ConfigReservaSchema.safeParse({ proveedorId: fila.proveedorId ?? fila.id, canalReserva: fila.canalReserva, correoReservas: fila.correoReservas ?? null,
    correoGrupos: json(fila.correoGrupos, null), fuente: fuente.success ? fuente.data : null });
  return { config: null, motivo: r.success ? motivoConfigInvalida(r.data) ?? "config de reservas inválida" : "config de reservas inválida", terminos };
}
