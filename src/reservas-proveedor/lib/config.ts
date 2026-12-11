// Puro · REQ-11253 (plan REQ-11153, PR 1): config de reserva bajo solicitud por proveedor.
// Un proveedor nuevo = una fila de config, no código (OCP). Sin config válida no se le solicita nada.
// Nunca guarda netos, comisiones ni cuentas (el repo es público).
import { z } from "zod";
import { ZONA_MX } from "@/proveedores/lib/horario";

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
  })
  .superRefine((c, ctx) => {
    if (c.canalReserva === "correo" && !c.correoReservas) ctx.addIssue({ code: "custom", path: ["correoReservas"], message: "canal correo sin correo de reservas" });
  });
export type ConfigReserva = z.output<typeof ConfigReservaSchema>;

const json = (v: unknown, def: unknown) => {
  if (typeof v !== "string") return v ?? def;
  try { return JSON.parse(v); } catch { return Symbol("json-invalido"); }
};

/**
 * REQ-11253: lee la fila de "Proveedor" (columnas de la migración 0041, JSON en texto, 0/1 en enteros)
 * y la valida. Una fila mala devuelve null: no se solicita nada a ese proveedor.
 */
export function leerConfigReserva(fila: Record<string, unknown> | null | undefined): ConfigReserva | null {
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
  });
  return r.success ? r.data : null;
}

// REQ-11253: solo se pide por correo a un proveedor con config válida, canal correo y modo encendido.
export function puedeSolicitarPorCorreo(c: ConfigReserva | null): c is ConfigReserva {
  return !!c && c.canalReserva === "correo" && c.reservaModo !== "apagado" && !!c.correoReservas;
}

// REQ-11253: a quién va la solicitud según el tamaño del grupo.
export function destinatariosReserva(c: ConfigReserva, personas: number): { para: string[]; cc: string[] } {
  const grupo = c.correoGrupos && personas >= c.correoGrupos.desde ? c.correoGrupos.correo : null;
  const para = [grupo ?? c.correoReservas].filter((x): x is string => !!x);
  return { para, cc: c.copiasReservas.filter((x) => !para.includes(x)) };
}
