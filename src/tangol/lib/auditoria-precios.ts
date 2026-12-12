/**
 * REQ-11322 · Auditoría de precios de Tangol: compara, para una muestra del catálogo, la cotización del sitio
 * (`tangolPeopleQuote`, la misma del paso de personas) contra el `TotalRackAmount` que Tangol devuelve en MakeBooking
 * **ModoTest** (nunca real). Es la misma comparación que hace el cobro automático (`decideCapture`, REQ-11321):
 * igual al centavo cobra; más barato hasta 2 % o 1 unidad cobra lo cotizado; cualquier otra diferencia pide OK.
 * Puro: casos, selección de opciones, día de prueba, entrada de MakeBooking, comparación, veredicto, tabla y resumen.
 * El I/O (pasarela, pausas, artifact) vive en `src/scripts/tangol-auditoria-precios.ts`. Sin neto, comisión ni ResellerId (REQ-1543).
 */
import type { TangolRates } from "./schemas";
import type { MakeBookingInput, MakeBookingResult, TravellerInput } from "./booking";
import { tangolCalendar, tangolDateOptions } from "@/booking/lib/tangol-steps";

export interface CasoAuditoria { nombre: "1 adulto" | "2 adultos" | "2 adultos + 1 niño"; adults: number; children: number; infants: number }

/** Casos que se cotizan por opción; el de niño solo si la opción trae tarifa de niño. */
// REQ-11322
export function casosAuditoria(tieneNino: boolean): CasoAuditoria[] {
  const base: CasoAuditoria[] = [
    { nombre: "1 adulto", adults: 1, children: 0, infants: 0 },
    { nombre: "2 adultos", adults: 2, children: 0, infants: 0 },
  ];
  return tieneNino ? [...base, { nombre: "2 adultos + 1 niño", adults: 2, children: 1, infants: 0 }] : base;
}

export interface OpcionAuditable { code: string; name: string; serviceId: number; tieneNino: boolean }

/** Opciones que el sitio puede reservar: alguna tarifa con id de servicio (`conDatosDeTarifas`, REQ-11300). */
// REQ-11322
export function opcionesConServicio(rates: TangolRates): OpcionAuditable[] {
  const out: OpcionAuditable[] = [];
  for (const o of rates.options) {
    const tarifas = rates.rates.filter((r) => r.option === o.code);
    const con = tarifas.find((r) => r.serviceId);
    if (!con?.serviceId) continue;
    out.push({ code: o.code, name: o.description ?? o.code, serviceId: con.serviceId, tieneNino: tarifas.some((r) => r.rackChild !== null && r.rackChild !== undefined) });
  }
  return out;
}

export type TipoAnomalia = "sin-serviceId" | "varios-serviceId" | "moneda-rara" | "sin-dia" | "error-tangol" | "sin-tarifas" | "no-modotest";
export interface Anomalia { tipo: TipoAnomalia; tourId: number; opcion?: string; texto: string }

/** Moneda de Tangol como texto comparable: «1» (enum USD de MakeBooking) y «usd» valen «USD». */
// REQ-11322
export function normalizaMoneda(m: string | null | undefined): string | null {
  if (m === null || m === undefined || m === "") return null;
  const t = String(m).trim().toUpperCase();
  return t === "1" ? "USD" : t;
}

/** Anomalías que se ven en las tarifas sin reservar: opción sin id de servicio, varios ids en una opción, moneda rara. */
// REQ-11322
export function anomaliasDeTarifas(rates: TangolRates): Anomalia[] {
  const out: Anomalia[] = [];
  if (!rates.rates.length) out.push({ tipo: "sin-tarifas", tourId: rates.tourId, texto: `el tour ${rates.tourId} no trae tarifas` });
  if (rates.currency !== null && rates.currency !== "USD") out.push({ tipo: "moneda-rara", tourId: rates.tourId, texto: `el tour ${rates.tourId} trae moneda «${rates.currency}» (el sitio cotiza en USD)` });
  for (const o of rates.options) {
    const tarifas = rates.rates.filter((r) => r.option === o.code);
    if (!tarifas.length) continue;
    const ids = [...new Set(tarifas.map((r) => r.serviceId).filter((s): s is number => typeof s === "number" && s > 0))];
    if (!ids.length) out.push({ tipo: "sin-serviceId", tourId: rates.tourId, opcion: o.code, texto: `la opción ${o.code} (${o.description ?? "sin nombre"}) no trae id de servicio en las tarifas: el sitio no la puede reservar` });
    if (ids.length > 1) out.push({ tipo: "varios-serviceId", tourId: rates.tourId, opcion: o.code, texto: `la opción ${o.code} tiene ${ids.length} ids de servicio (${ids.join(", ")}): la reserva usa el primero aunque no sea la tarifa vigente` });
    const raras = [...new Set(tarifas.map((r) => r.currency).filter((c) => c !== null && c !== "USD"))];
    for (const c of raras) out.push({ tipo: "moneda-rara", tourId: rates.tourId, opcion: o.code, texto: `tarifa de la opción ${o.code} con moneda «${c}» (el sitio cotiza en USD)` });
  }
  return out;
}

const isoDia = (d: Date) => d.toISOString().slice(0, 10);

/** Primer día ≥ hoy + `desde` días en que la opción sale (`tangolCalendar` + `tangolDateOptions`, regla de `isDateBookable`); null si no hay en 6 meses. */
// REQ-11322
export function primerDiaDeOpcion(rates: TangolRates, code: string, o: { now: Date; desde: number }): string | null {
  const cal = tangolCalendar(rates, { today: isoDia(o.now), now: o.now, months: 6 });
  if (!cal) return null;
  const limite = isoDia(new Date(o.now.getTime() + o.desde * 864e5));
  for (const m of cal.months) for (const d of m.days) {
    if (!d.bookable || d.date < limite) continue;
    if (tangolDateOptions(rates, d.date, { now: o.now }).some((x) => x.code === code)) return d.date;
  }
  return null;
}

/** Entrada de MakeBooking como la manda el sitio (REQ-10566 + formato REQ-11300 después), pero SIEMPRE ModoTest. */
// REQ-11322
export function entradaAuditoria(p: { tourId: number; optionCode: string; optionName?: string; date: string; ref: string; caso: CasoAuditoria }): MakeBookingInput {
  const viajero = (ageBand: TravellerInput["ageBand"], i: number): TravellerInput => ({ ageBand, firstName: "Prueba", lastName: "TravelPuzzle", ...(i === 0 ? { hotel: "TravelerHotel" } : {}) });
  const travellers: TravellerInput[] = [];
  for (let i = 0; i < p.caso.adults; i++) travellers.push(viajero("ADU", travellers.length));
  for (let i = 0; i < p.caso.children; i++) travellers.push(viajero("CHD", travellers.length));
  for (let i = 0; i < p.caso.infants; i++) travellers.push(viajero("INF", travellers.length));
  return {
    idempotencyKey: `tangol-auditoria-${p.ref}`,
    bookingReference: p.ref,
    languageCode: "ESP",
    currency: "USD",
    contactEmail: "reservas@travelpuzzle.com.mx",
    contactPhone: "+525500000000",
    comments: "Auditoría de precios de Travel Puzzle (ModoTest).",
    travellers,
    tour: { tourId: p.tourId, optionCode: p.optionCode, ...(p.optionName ? { optionName: p.optionName } : {}), date: p.date, currency: 1, tourLanguage: 2 },
    modoTest: true,
  };
}

export type Veredicto = "OK" | "≤2 %" | "ROJO";
/** Misma tolerancia que el cobro (REQ-11321): más barato hasta 2 % o 1 unidad, lo que sea mayor. */
export const TOLERANCIA_BAJA_PCT = 0.02;
export const TOLERANCIA_BAJA_MIN = 1;

// REQ-11322
export function veredictoPrecio(sitio: { total: number; currency: string | null }, tangol: { total: number | null; currency: string | null }): Veredicto {
  if (tangol.total === null || !Number.isFinite(tangol.total)) return "ROJO";
  if (normalizaMoneda(tangol.currency) !== normalizaMoneda(sitio.currency)) return "ROJO";
  if (Math.abs(tangol.total - sitio.total) < 0.005) return "OK";
  if (tangol.total > sitio.total) return "ROJO";
  const baja = sitio.total - tangol.total;
  return baja <= Math.max(TOLERANCIA_BAJA_MIN, sitio.total * TOLERANCIA_BAJA_PCT) + 1e-9 ? "≤2 %" : "ROJO";
}

export type VeredictoFila = Veredicto | "ERROR" | "SIN COTIZACIÓN";
export interface FilaAuditoria {
  tourId: number; opcion: string; caso: string; fecha: string;
  sitio: number | null; monedaSitio: string | null;
  tangol: number | null; monedaTangol: string | null;
  diferencia: number | null; veredicto: VeredictoFila; nota: string;
}

type RespuestaTangol = Pick<MakeBookingResult, "outcome" | "totalRackAmount" | "currency" | "error" | "modoTest">;
const r2 = (n: number) => Math.round(n * 100) / 100;

// REQ-11322
export function filaAuditoria(p: { tourId: number; opcion: string; caso: string; fecha: string; sitio: { total: number; currency: string | null } | null; tangol?: RespuestaTangol; sinCotizacion?: string }): FilaAuditoria {
  const base = { tourId: p.tourId, opcion: p.opcion, caso: p.caso, fecha: p.fecha };
  if (!p.sitio) return { ...base, sitio: null, monedaSitio: null, tangol: null, monedaTangol: null, diferencia: null, veredicto: "SIN COTIZACIÓN", nota: p.sinCotizacion ?? "" };
  const t = p.tangol;
  if (!t || t.outcome !== "confirmed" || t.totalRackAmount === null) {
    const nota = t ? `${t.error?.code ?? ""} ${t.error?.message ?? (t.outcome === "confirmed" ? "sin TotalRackAmount" : t.outcome)}`.trim() : "sin respuesta";
    return { ...base, sitio: p.sitio.total, monedaSitio: p.sitio.currency, tangol: null, monedaTangol: t?.currency ?? null, diferencia: null, veredicto: "ERROR", nota };
  }
  const veredicto = veredictoPrecio(p.sitio, { total: t.totalRackAmount, currency: t.currency });
  const notas: string[] = [];
  if (normalizaMoneda(t.currency) !== normalizaMoneda(p.sitio.currency)) notas.push(`moneda ${p.sitio.currency ?? "?"} vs ${t.currency ?? "?"}`);
  if (t.modoTest === false) notas.push("NO fue ModoTest");
  return { ...base, sitio: p.sitio.total, monedaSitio: p.sitio.currency, tangol: t.totalRackAmount, monedaTangol: t.currency, diferencia: r2(t.totalRackAmount - p.sitio.total), veredicto, nota: notas.join("; ") };
}

const num = (n: number | null, signo = false) => (n === null ? "-" : `${signo && n > 0 ? "+" : ""}${n.toFixed(2)}`);

// REQ-11322
export function tablaAuditoria(filas: FilaAuditoria[]): string {
  const cab = "| Tour | Opción | Caso | Fecha | Sitio USD | Tangol USD | Diferencia | Veredicto | Nota |";
  const sep = "|---|---|---|---|---|---|---|---|---|";
  const cuerpo = filas.map((f) => `| ${f.tourId} | ${f.opcion} | ${f.caso} | ${f.fecha} | ${num(f.sitio)} | ${num(f.tangol)} | ${num(f.diferencia, true)} | [${f.veredicto}] | ${f.nota.replace(/\|/g, "/")} |`);
  return [cab, sep, ...cuerpo].join("\n");
}

export interface ResumenAuditoria { total: number; ok: number; tolerancia: number; rojo: number; errores: number; sinCotizacion: number; anomalias: number; verde: boolean; texto: string }

// REQ-11322
export function resumenAuditoria(filas: FilaAuditoria[], anomalias: Anomalia[]): ResumenAuditoria {
  const c = (v: VeredictoFila) => filas.filter((f) => f.veredicto === v).length;
  const r = { total: filas.length, ok: c("OK"), tolerancia: c("≤2 %"), rojo: c("ROJO"), errores: c("ERROR"), sinCotizacion: c("SIN COTIZACIÓN"), anomalias: anomalias.length };
  // Sin comparaciones no hay evidencia; un error de Tangol o una reserva que no fue ModoTest tampoco dejan verde.
  const bloquea = anomalias.some((a) => a.tipo === "no-modotest" || a.tipo === "error-tangol");
  const verde = r.total > 0 && r.rojo === 0 && r.errores === 0 && !bloquea;
  const lineas = [
    `**Resumen:** ${r.total} comparaciones · OK ${r.ok} · ≤2 % ${r.tolerancia} · ROJO ${r.rojo} · errores ${r.errores} · sin cotización del sitio ${r.sinCotizacion} · anomalías ${r.anomalias}.`,
    ...(anomalias.length ? ["", "**Anomalías:**", ...anomalias.map((a) => `- ${a.tipo}: ${a.texto}`)] : []),
    "",
    verde
      ? "**Resultado: VERDE** (todo igual o dentro de la tolerancia del cobro)."
      : r.total === 0 ? "**Resultado: ROJO** (no hubo ninguna comparación: sin evidencia)." : "**Resultado: ROJO** (hay diferencias, errores o anomalías que revisar).",
  ];
  return { ...r, verde, texto: lineas.join("\n") };
}
