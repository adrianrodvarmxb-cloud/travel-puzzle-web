// Puro · REQ-11667 (ola 2 de REQ-11657): los datos que el convenio del operador exige y la compra no trae (pasaporte,
// vuelos, dieta…) los da el viajero en «Mi cuenta» después de comprar, como GetYourGuide y Viator. Se reenvían al operador
// por el hilo de la reserva y en la base solo queda la marca de enviado (nunca el pasaporte). Sin Date.now().
import { armarCorreo, type Correo } from "@/proveedores/lib/correo";
import { firmaSeguimiento } from "@/proveedores/lib/metodo-seguimiento";
import { bloqueosSolicitud, ETIQUETAS, saludoDe } from "./solicitud";
import type { DatoReserva, Trato } from "./config";
import type { Ref } from "./avisos";

/** Lo que la compra ya trae (datosDeViaje): no se le vuelve a pedir al viajero. */
const DE_LA_COMPRA: readonly DatoReserva[] = ["nombres", "fechas", "recogida"];
/** Estados en que la solicitud ya salió al operador (hay hilo) y sigue viva. */
const VIVAS = ["enviada", "recordada", "revision", "confirmada"];

// REQ-11667
export function faltantesParaViajero(datosObligatorios: readonly DatoReserva[], s: { estado: string; detalle: { datosEnviadosAt?: string; canceladaPorCliente?: string; reemplazadaPorCambio?: string } }): DatoReserva[] {
  if (!VIVAS.includes(s.estado) || s.detalle.datosEnviadosAt || s.detalle.canceladaPorCliente || s.detalle.reemplazadaPorCambio) return [];
  return datosObligatorios.filter((k) => !DE_LA_COMPRA.includes(k));
}

// Control y saltos raros fuera; el texto del viajero va tal cual al operador.
const limpio = (v: unknown) => (typeof v === "string" ? v.replace(/[\u0000-\u0008\u000B-\u001F\u007F]/g, "").trim() : "");

/** Ruta del formulario «Datos para el operador»; el idioma va siempre para que el viajero no caiga en español. */
// REQ-11895
export const rutaDatos = (ref: string, q: { idioma: string } & Record<string, string>) => `/mi-cuenta/reservas/${encodeURIComponent(ref)}/datos?${new URLSearchParams(q)}`;

/** REQ-11770: los datos que identifican a CADA viajero; lo demás (vuelos, dieta, contacto…) va una vez por reserva. */
export const porViajero = (k: DatoReserva): boolean => k === "pasaporte" || k === "documento";
export const CAMPOS_VIAJERO = { pasaporte: ["nombre", "numero", "nacionalidad", "vence"], documento: ["nombre", "numero"] } as const;
/** shortcut: tope de 40 viajeros por reserva; un grupo mayor manda la lista por el chat con Mila. */
export const viajerosDe = (c: { adultos?: number; menores?: number; infantes?: number } | null) => Math.min(40, Math.max(1, (c?.adultos ?? 0) + (c?.menores ?? 0) + (c?.infantes ?? 0)));

// REQ-11770: una línea por viajero; null si a alguno le falta algo.
function filasDeViajeros(k: "pasaporte" | "documento", form: Record<string, unknown>, viajeros: number, idioma: "es" | "en"): string | null {
  const filas: string[] = [];
  for (let i = 1; i <= viajeros; i++) {
    const partes: string[] = [];
    for (const campo of CAMPOS_VIAJERO[k]) {
      const v = limpio(form[`${k}_${i}_${campo}`]).replace(/\s+/g, " ");
      if (v.length < 2 || v.length > 100 || (campo === "vence" && !/^\d{4}-\d{2}-\d{2}$/.test(v))) return null;
      partes.push(campo === "vence" ? `${idioma === "en" ? "expires" : "vence"} ${v}` : v);
    }
    filas.push(`${i}. ${partes.join(" · ")}`);
  }
  return `\n${filas.join("\n")}`;
}

// REQ-10793: estos campos pueden traer datos de salud (sensibles); llevan su propia casilla expresa, no premarcada (dictamen §E).
const SENSIBLES: readonly DatoReserva[] = ["dieta", "necesidades"];
/** El campo que lleva la casilla debajo: el último sensible que se pide; null si no se pide ninguno. */
export const campoConCasillaSensible = (faltantes: readonly DatoReserva[]): DatoReserva | null => faltantes.filter((k) => SENSIBLES.includes(k)).at(-1) ?? null;

// REQ-11667 REQ-10793 REQ-11770: sin consentimiento (y sin el expreso, si se piden datos sensibles) no sale nada.
export function validarDatos(faltantes: readonly DatoReserva[], form: Record<string, unknown>, { viajeros = 1, idioma = "es" }: { viajeros?: number; idioma?: "es" | "en" } = {}): { ok: true; datos: Partial<Record<DatoReserva, string>> } | { ok: false; campo: DatoReserva | "consentimiento" } {
  if (form.consiento !== "si" || (campoConCasillaSensible(faltantes) && form.consiento_sensibles !== "si")) return { ok: false, campo: "consentimiento" };
  const datos: Partial<Record<DatoReserva, string>> = {};
  for (const k of faltantes) {
    const v = porViajero(k) ? filasDeViajeros(k as "pasaporte" | "documento", form, viajeros, idioma) : limpio(form[k]);
    if (!v || v.length < 2 || (!porViajero(k) && v.length > 600)) return { ok: false, campo: k };
    datos[k] = v;
  }
  return { ok: true, datos };
}

const T = {
  usted: { asunto: "Datos de los viajeros", intro: (f: string) => `Les compartimos los datos de los viajeros que pide su convenio para la reserva ${f}:`, cierre: "Quedamos atentos. Muchas gracias por su apoyo." },
  tu: { asunto: "Datos de los viajeros", intro: (f: string) => `Te compartimos los datos de los viajeros que pide tu convenio para la reserva ${f}:`, cierre: "Quedamos atentos. ¡Muchas gracias!" },
  en: { asunto: "Traveler details", intro: (f: string) => `Please find below the traveler details your agreement requires for booking ${f}:`, cierre: "Thank you very much for your help." },
};

// REQ-11667
export function correoDatos(p: { proveedorId: string; saludo?: string | null; trato?: Trato; para: string[]; cc: string[]; folio: string; viaje: string; idioma: "es" | "en"; messageId: string | null; datos: Partial<Record<DatoReserva, string>> }): Correo | null {
  const trato: Trato = p.trato ?? "usted";
  const t = p.idioma === "en" ? T.en : trato === "tu" ? T.tu : T.usted;
  const valores = Object.values(p.datos).filter((v): v is string => !!v);
  if (!valores.length) return null;
  const lineas = (Object.keys(p.datos) as DatoReserva[]).map((k) => `${ETIQUETAS[k][p.idioma]}: ${porViajero(k) ? p.datos[k] : p.datos[k]!.replace(/\r?\n+/g, "\n> ") /* REQ-12267: texto del viajero marcado */}`);
  const asunto = `Re: [${p.folio}] ${t.asunto} · ${p.viaje}`;
  const cuerpo = `${saludoDe({ saludo: p.saludo ?? null, idioma: p.idioma, trato })}\n\n${t.intro(p.folio)}\n\n${lineas.join("\n")}\n\n${t.cierre}`;
  const firma = firmaSeguimiento(p.proveedorId, p.idioma);
  // El filtro revisa NUESTRO texto: lo que escribió el viajero se tapa (un pasaporte no es una cuenta).
  if (bloqueosSolicitud(`${asunto}\n${cuerpo}\n${firma}`, [p.folio, ...valores]).length) return null;
  const c = armarCorreo({ para: p.para, asunto, cuerpo, idioma: p.idioma, inReplyTo: p.messageId ?? undefined, firma });
  if (!c) return null;
  return { ...c, cc: [...c.cc, ...p.cc.filter((x) => !c.cc.includes(x))], idempotencyKey: `reserva-${p.folio}-datos` };
}

// REQ-11667: aviso al PO sin los datos (solo qué se mandó).
export const avisoDatosEnviados = (r: Ref, campos: readonly DatoReserva[]) => ({
  asunto: `${r.folio}: el viajero mandó sus datos a ${r.proveedor}`,
  texto: `${r.viaje}\nSe reenviaron por el hilo de la reserva: ${campos.map((k) => ETIQUETAS[k].es.toLowerCase()).join(", ")}. No se guardaron en la base.`,
});
