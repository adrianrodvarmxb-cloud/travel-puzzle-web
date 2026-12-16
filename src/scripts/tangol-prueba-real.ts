// REQ-11316: UNA reserva REAL de prueba en Tangol (un adulto del equipo, tour barato, fecha lejana) y su cancelación en la
// misma corrida. Solo corre desde el workflow «Prueba real de reserva en Tangol» con CONFIRMAR=SI y la pasarela en vivo
// (REQ-11315). Usa el mismo camino que el sitio: GetTourRates → formato Tangol (REQ-11300) → MakeBooking → CancelBooking.
// Salida: 0 reservó y canceló · 1 no reservó o fue ModoTest · 2 RESERVÓ Y NO CANCELÓ (cancelar a mano). Sin credenciales ni netos.
import { createTangolApi } from "@/tangol/api";
import { tangolRatesRequest } from "@/tangol/lib/rates-request";
import { tangolCalendar, tangolDateOptions } from "@/booking/lib/tangol-steps";
import { primerDiaOfrecido } from "@/tangol/lib/matriz-g6";
import { debeMarcarCancelada, entradaPruebaReal, reservaDesdeConsulta, sqlMarcarCanceladaPruebaReal, veredictoPruebaReal } from "@/tangol/lib/prueba-real";
import { mkdirSync, writeFileSync } from "node:fs";
import { conDatosDeTarifas } from "@/tangol/booking-deps";
import { bloqueDiagnostico, etiquetaConsulta, variantesDiagnostico } from "@/tangol/lib/consulta-reserva";
import { consultarEstadoTangol } from "@/tangol/consulta-estado";

const tourId = Number(process.argv[2]);
const desde = Math.max(1, Math.min(150, Number(process.argv[3] ?? "20") || 20));
const { GATEWAY_URL, GATEWAY_SECRET, CONFIRMAR } = process.env;
// REQ-11316: VIAJERO sitio|tangol e IDIOMA ESP|ENG para comparar con el ejemplo de Hernán que confirmó.
const viajero = process.env.VIAJERO === "tangol" ? "tangol" : "sitio";
const idioma = process.env.IDIOMA === "ENG" ? "ENG" : "ESP";
if (!GATEWAY_URL || !GATEWAY_SECRET) { console.error("Faltan GATEWAY_URL o GATEWAY_SECRET"); process.exit(1); }

/**
 * REQ-11452 (INC-036, reincidencia): ACCION=consultar → SOLO GetBookingDetails (lectura) con tres variantes: solo OX,
 * OX + referencia y solo referencia. Imprime la respuesta cruda de Tangol sin datos personales y lo que interpreta
 * `parseBookingDetails`. No llama a MakeBooking ni a CancelBooking y no escribe archivos para D1. No pide CONFIRMAR=SI.
 */
// REQ-11452
async function soloConsultar(): Promise<never> {
  const ref = /^[A-Z0-9-]{4,40}$/.test(process.env.REFERENCIA ?? "") ? process.env.REFERENCIA! : null;
  const ox = /^[A-Z0-9]{3,20}$/.test(process.env.CONFIRMACION ?? "") ? process.env.CONFIRMACION! : null;
  const variantes = variantesDiagnostico(ref, ox);
  if (!variantes.length) { console.error("Modo consultar: falta referencia o confirmacion."); process.exit(1); }
  const api = createTangolApi({ config: { gatewayUrl: GATEWAY_URL!, secret: GATEWAY_SECRET! }, fetch });
  console.log(`Solo consultar (lectura; sin MakeBooking, sin CancelBooking, sin D1): referencia=${ref ?? "-"} · confirmacion=${ox ?? "-"}`);
  const resumen: string[] = [];
  for (const q of variantes) {
    const r = await api.getBookingDetailsCrudo(q).catch((e: unknown) => ({ error: e instanceof Error ? e.message : String(e) }));
    console.log(bloqueDiagnostico(q, r));
    resumen.push(`${etiquetaConsulta(q)}: ${"error" in r ? `error (${r.error})` : `${r.interpretado.status} · Status crudo ${JSON.stringify(r.interpretado.statusCrudo ?? null)}`}`);
  }
  console.log(`Resumen: ${resumen.join(" | ")}`);
  process.exit(0);
}
const soloLectura = process.env.ACCION === "consultar";
if (!soloLectura && (!Number.isInteger(tourId) || tourId <= 0)) { console.error("Uso: tangol-prueba-real.ts <tourId> [diasDeAnticipacion]"); process.exit(1); }
if (!soloLectura && CONFIRMAR !== "SI") { console.error("Sin CONFIRMAR=SI no se reserva en real."); process.exit(1); }

async function main(): Promise<never> {
  const api = createTangolApi({ config: { gatewayUrl: GATEWAY_URL!, secret: GATEWAY_SECRET! }, fetch });
  // REQ-11337: con CONFIRMACION (OX…) se consulta y cancela por el número de Tangol; por folio solo, Tangol responde «unknown».
  const confirmacion = /^[A-Z0-9]{3,20}$/.test(process.env.CONFIRMACION ?? "") ? process.env.CONFIRMACION! : null;
  let estadoConsultado: "confirmed" | "canceled" | "unknown" | null = null;
  const consultar = async (referencia: string): Promise<Awaited<ReturnType<typeof api.makeBooking>>> => {
    // REQ-11453: OX solo primero, luego OX + folio, luego folio; registra el Status crudo si nada aclara.
    const d = await consultarEstadoTangol((q) => api.getBookingDetails(q), { ref: referencia, ox: confirmacion }, (m) => console.log(m)).catch((e: unknown) => { console.log(`GetBookingDetails: error (${e instanceof Error ? e.message : "?"})`); return null; });
    estadoConsultado = d?.status ?? null;
    console.log(`GetBookingDetails ${referencia}: ${d ? `${d.status} · confirmación ${d.bookingConfirmation ?? "-"} · fecha ${d.travelDate ?? "-"} · total ${d.total ?? "?"} ${d.currency ?? ""}` : "sin respuesta"}`);
    return reservaDesdeConsulta(referencia, d, confirmacion);
  };
  // REQ-11316: solo consultar y cancelar una referencia previa (argv 4), sin reservar.
  const soloRef = process.argv[4];
  if (soloRef) {
    const make = await consultar(soloRef);
    let cancel = null;
    if (make.outcome === "confirmed" && make.bookingConfirmation) {
      cancel = await api.cancelBooking({ bookingReference: soloRef, bookingConfirmation: make.bookingConfirmation, currency: "USD", modoTest: false, comments: "Prueba de integración de Travel Puzzle" }).catch(() => null);
      if (cancel) console.log(`CancelBooking: ${cancel.outcome} · monto de cancelación ${cancel.totalCancelAmount ?? "?"} ${cancel.currency ?? ""}${cancel.error ? ` · error ${cancel.error.code ?? ""} ${cancel.error.message ?? ""}` : ""}`);
    }
    const v = veredictoPruebaReal(make, cancel);
    console.log(`${v.codigo === 0 ? "[VERDE]" : "[ROJO]"} ${v.texto}`);
    // REQ-11417 (INC-036): cancelada en Tangol → la fila de la base del sitio también debe quedar CANCELLED (como REQ-11343).
    // El workflow ejecuta este SQL en D1 con wrangler; aquí solo se escribe el archivo.
    if (debeMarcarCancelada(cancel, estadoConsultado)) {
      const sql = sqlMarcarCanceladaPruebaReal({ referencia: soloRef, confirmacion });
      if (sql) {
        mkdirSync("tmp/prueba-real", { recursive: true });
        writeFileSync("tmp/prueba-real/marcar-cancelada.sql", `${sql.update}\n`);
        writeFileSync("tmp/prueba-real/verificar.sql", `${sql.verificar}\n`);
        console.log(`Base del sitio: se dejará CANCELLED la reserva de ${soloRef}${confirmacion ? ` / ${confirmacion}` : ""} si existe en OctoBooking (paso siguiente del workflow).`);
      } else {
        console.log(`::warning::Base del sitio: ${soloRef} no tiene formato de folio; NO se marcó CANCELLED. Revísalo a mano.`);
      }
    }
    process.exit(v.codigo === 1 && make.outcome !== "confirmed" ? 0 : v.codigo);
  }
  const now = new Date();
  const rates = await api.getTourRates(tangolRatesRequest({ TANGOL_LANGUAGE_CODE: process.env.TANGOL_LANGUAGE_CODE, TANGOL_CURRENCY_CODE: process.env.TANGOL_CURRENCY_CODE }, tourId));
  const cal = tangolCalendar(rates, { today: now.toISOString().slice(0, 10), now, months: 6 });
  const limite = new Date(now.getTime() + desde * 864e5).toISOString().slice(0, 10);
  const date = primerDiaOfrecido(cal ? { ...cal, months: cal.months.map((m) => ({ ...m, days: m.days.filter((d) => d.date >= limite) })) } : cal);
  if (!date) { console.log(`[ROJO] tour ${tourId}: sin días ofrecidos desde ${limite}; elige otro tour.`); process.exit(1); }
  const option = tangolDateOptions(rates, date, { now })[0];
  if (!option) { console.log(`[ROJO] tour ${tourId}: el ${date} no tiene opción.`); process.exit(1); }
  const op = rates.options.find((o) => o.code === option.code);
  const tarifa = rates.rates.find((r) => r.option === option.code);
  console.log(`Tour ${tourId} · opción ${option.code} (${op?.description ?? "?"}) · fecha ${date} · salida ${op?.startTime ?? "?"}`);
  console.log(`Política: cancelación sin cargo hasta ${op?.hoursCancelation ?? "?"} h antes · reserva hasta ${op?.hoursBooking ?? "?"} h antes · id de servicio ${tarifa?.serviceId ?? "?"}`);
  if (op?.hoursCancelation != null && desde * 24 <= op.hoursCancelation) { console.log(`[ROJO] la fecha (${desde} días) no deja margen para cancelar sin cargo (${op.hoursCancelation} h). Sube la anticipación.`); process.exit(1); }

  const ref = `TP-PR-${now.toISOString().replace(/\D/g, "").slice(0, 14)}`;
  const input = await conDatosDeTarifas(entradaPruebaReal({ tourId, optionCode: option.code, optionName: op?.description ?? undefined, date, ref, now, viajero, idioma }), api, now);
  console.log(`Reservando EN REAL ${ref} (viajero ${viajero}, LanguageCode ${idioma}, modoTest=${String(input.modoTest)}, TourId del servicio ${input.tour.tourId}, Type ${input.tour.type})…`);
  // REQ-11316: argv[4] = referencia de una corrida anterior solo para consultar/cancelar (sin reservar de nuevo).
  let make: Awaited<ReturnType<typeof api.makeBooking>>;
  try {
    make = await api.makeBooking(input);
  } catch (e) {
    // REQ-11316: si la pasarela o Tangol fallan a medias (p. ej. error SQL del lado de Tangol), se consulta antes de dar por no reservada.
    console.log(`MakeBooking: error (${e instanceof Error ? e.message : "?"}). Consultando GetBookingDetails de ${ref}…`);
    make = await consultar(ref);
  }
  console.log(`MakeBooking: ${make.outcome} · confirmación ${make.bookingConfirmation ?? "-"} · ModoTest=${String(make.modoTest)} · total ${make.totalRackAmount ?? "?"} ${make.currency ?? ""}${make.error ? ` · error ${make.error.code ?? ""} ${make.error.message ?? ""}` : ""}`);

  let cancel = null;
  if (make.outcome === "confirmed" && make.bookingConfirmation && make.modoTest === false) {
    cancel = await api.cancelBooking({ bookingReference: ref, bookingConfirmation: make.bookingConfirmation, currency: "USD", modoTest: false, comments: "Prueba de integración de Travel Puzzle" }).catch((e: unknown) => { console.log(`CancelBooking: error de la pasarela (${e instanceof Error ? e.message : "?"})`); return null; });
    if (cancel) console.log(`CancelBooking: ${cancel.outcome} · monto de cancelación ${cancel.totalCancelAmount ?? "?"} ${cancel.currency ?? ""} · ModoTest=${String(cancel.modoTest)}${cancel.error ? ` · error ${cancel.error.code ?? ""} ${cancel.error.message ?? ""}` : ""}`);
  }
  const v = veredictoPruebaReal(make, cancel);
  console.log(`${v.codigo === 0 ? "[VERDE]" : "[ROJO]"} ${v.texto}`);
  if (v.codigo === 2) console.log(`::error::${v.texto}`);
  process.exit(v.codigo);
}
(soloLectura ? soloConsultar() : main()).catch((e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
