// REQ-11322: auditoría de precios de Tangol en ModoTest. Para una muestra del catálogo compara el total que cotiza el sitio
// (`tangolPeopleQuote`, el mismo del paso de personas) con el TotalRackAmount que Tangol devuelve en MakeBooking ModoTest,
// con el mismo camino que la reserva real (GetTourRates → conDatosDeTarifas/conFormatoTangol → MakeBooking) pero SIEMPRE
// modoTest:true: no reserva nada real ni cobra. Solo corre desde el workflow «Auditoría de precios de Tangol (ModoTest)».
// Límites acordados con Tangol: secuencial, 4 s entre peticiones (≤ 15 por minuto). Salida 0 = VERDE; 1 = ROJO/errores;
// 2 = Tangol respondió que NO fue ModoTest (se intenta cancelar y se detiene). Sin credenciales, ResellerId, netos ni comisión.
import { writeFileSync } from "node:fs";
import { createTangolApi } from "@/tangol/api";
import { tangolRatesRequest } from "@/tangol/lib/rates-request";
import { tangolPeopleQuote } from "@/booking/lib/tangol-steps";
import { conDatosDeTarifas } from "@/tangol/booking-deps";
import {
  anomaliasDeTarifas, casosAuditoria, entradaAuditoria, filaAuditoria, opcionesConServicio, primerDiaDeOpcion,
  resumenAuditoria, tablaAuditoria, type Anomalia, type FilaAuditoria,
} from "@/tangol/lib/auditoria-precios";

const { GATEWAY_URL, GATEWAY_SECRET } = process.env;
const toursArg = (process.env.TOURS ?? "").split(",").map((s) => s.trim()).filter(Boolean);
const cantidad = Math.max(0, Math.min(40, Number(process.env.CANTIDAD ?? "0") || 0));
const desde = Math.max(3, Math.min(150, Number(process.env.DESDE ?? "3") || 3));
const salida = process.env.SALIDA || "auditoria-precios-tangol.md";
const PAUSA_MS = 4000;
if (!GATEWAY_URL || !GATEWAY_SECRET) { console.error("Faltan GATEWAY_URL o GATEWAY_SECRET"); process.exit(1); }
if (toursArg.some((t) => !/^\d+$/.test(t))) { console.error("TOURS: ids de Tangol separados por coma"); process.exit(1); }
if (!toursArg.length && !cantidad) { console.error("Uso: TOURS=48042,2490 o CANTIDAD=N (tours de Buenos Aires por id ascendente)"); process.exit(1); }

const pausa = () => new Promise((r) => setTimeout(r, PAUSA_MS));
const env = { TANGOL_LANGUAGE_CODE: process.env.TANGOL_LANGUAGE_CODE, TANGOL_CURRENCY_CODE: process.env.TANGOL_CURRENCY_CODE };

async function main(): Promise<never> {
  const api = createTangolApi({ config: { gatewayUrl: GATEWAY_URL!, secret: GATEWAY_SECRET! }, fetch });
  const now = new Date();
  let peticiones = 0;
  const llamar = async <T,>(f: () => Promise<T>): Promise<T> => { if (peticiones++) await pausa(); return f(); };

  // REQ-11322: muestra por cantidad = tours de Buenos Aires (GetDestinations AR → GetTourList), por id ascendente. No usa D1.
  let tours = toursArg.map(Number);
  if (!tours.length) {
    const destinos = await llamar(() => api.getDestinations("AR"));
    const bue = destinos.items.find((d) => /buenos aires/i.test(d.name));
    if (!bue) { console.log("[ROJO] Tangol no devolvió el destino Buenos Aires (AR)."); process.exit(1); }
    const lista = await llamar(() => api.getTourList({ destinationId: bue.id, languageCode: 0, currency: 1 }));
    tours = lista.items.map((t) => t.tourId).sort((a, b) => a - b).slice(0, cantidad);
    console.log(`Muestra: ${tours.length} de ${lista.items.length} tours de ${bue.name} (id ${bue.id}): ${tours.join(", ")}`);
  }

  const filas: FilaAuditoria[] = [];
  const anomalias: Anomalia[] = [];
  const inicio = now.toISOString().replace(/\D/g, "").slice(0, 12);
  let fatal: string | null = null;

  bucle: for (const tourId of tours) {
    let rates;
    try { rates = await llamar(() => api.getTourRates(tangolRatesRequest(env, tourId))); } catch (e) {
      anomalias.push({ tipo: "error-tangol", tourId, texto: `GetTourRates del tour ${tourId}: ${e instanceof Error ? e.message : "error"}` }); continue;
    }
    anomalias.push(...anomaliasDeTarifas(rates));
    const opciones = opcionesConServicio(rates);
    console.log(`Tour ${tourId} · moneda ${rates.currency ?? "?"} · ${rates.options.length} opciones, ${opciones.length} con id de servicio, ${rates.rates.length} tarifas`);
    // REQ-11322: conDatosDeTarifas vuelve a pedir GetTourRates (idioma ESP) como la reserva real; se pide una sola vez por tour.
    let ratesReserva: Awaited<ReturnType<typeof api.getTourRates>> | null = null;
    const apiReserva = { getTourRates: async (p: { tourId: number; languageCode: string; currency: string }) => (ratesReserva ??= await llamar(() => api.getTourRates(p))) };
    for (const op of opciones) {
      const fecha = primerDiaDeOpcion(rates, op.code, { now, desde });
      if (!fecha) { anomalias.push({ tipo: "sin-dia", tourId, opcion: op.code, texto: `la opción ${op.code} (${op.name}) del tour ${tourId} no tiene días ofrecidos desde hoy + ${desde} días (6 meses)` }); continue; }
      for (const [i, caso] of casosAuditoria(op.tieneNino).entries()) {
        const q = tangolPeopleQuote(rates, { date: fecha, option: op.code, ...caso });
        if (!q.ok || q.total === null) { filas.push(filaAuditoria({ tourId, opcion: op.code, caso: caso.nombre, fecha, sitio: null, sinCotizacion: q.reason ?? "sin total" })); continue; }
        const ref = `TP-AUD-${inicio}-${tourId}-${op.code}-${i}`.replace(/[^A-Za-z0-9-]/g, "").slice(0, 40);
        let r;
        try {
          const input = await conDatosDeTarifas(entradaAuditoria({ tourId, optionCode: op.code, optionName: op.name, date: fecha, ref, caso }), apiReserva, now);
          if (input.modoTest !== true) throw new Error("la entrada no es ModoTest: se detiene");
          r = await llamar(() => api.makeBooking(input));
        } catch (e) {
          const msg = e instanceof Error ? e.message : "error";
          anomalias.push({ tipo: "error-tangol", tourId, opcion: op.code, texto: `MakeBooking ${caso.nombre} (${fecha}): ${msg}` });
          filas.push(filaAuditoria({ tourId, opcion: op.code, caso: caso.nombre, fecha, sitio: { total: q.total, currency: q.currency }, tangol: { outcome: "doubtful", totalRackAmount: null, currency: null, error: { code: null, message: msg }, modoTest: null } }));
          continue;
        }
        const fila = filaAuditoria({ tourId, opcion: op.code, caso: caso.nombre, fecha, sitio: { total: q.total, currency: q.currency }, tangol: r });
        filas.push(fila);
        if (r.outcome !== "confirmed" && r.error) anomalias.push({ tipo: "error-tangol", tourId, opcion: op.code, texto: `MakeBooking ${caso.nombre} (${fecha}): ${r.error.code ?? ""} ${r.error.message ?? r.outcome}`.trim() });
        console.log(`  ${op.code} · ${caso.nombre} · ${fecha} · sitio ${fila.sitio?.toFixed(2)} ${fila.monedaSitio ?? ""} · Tangol ${fila.tangol?.toFixed(2) ?? "-"} ${fila.monedaTangol ?? ""} · [${fila.veredicto}]${fila.nota ? ` · ${fila.nota}` : ""}`);
        // REQ-11322: si Tangol dice que NO fue ModoTest, se intenta cancelar esa reserva y se detiene todo (nunca debe pasar: modoTest:true siempre).
        if (r.outcome === "confirmed" && r.modoTest === false && r.bookingConfirmation) {
          const k = await llamar(() => api.cancelBooking({ bookingReference: ref, bookingConfirmation: r.bookingConfirmation!, currency: "USD", modoTest: false, comments: "Auditoría de precios de Travel Puzzle: reserva no deseada" })).catch(() => null);
          fatal = `Tangol respondió que la reserva ${r.bookingConfirmation} (${ref}) NO fue ModoTest; cancelación: ${k?.outcome ?? "sin respuesta"}. Revisar con Tangol.`;
          anomalias.push({ tipo: "no-modotest", tourId, opcion: op.code, texto: fatal });
          break bucle;
        }
      }
    }
  }

  const tabla = tablaAuditoria(filas);
  const res = resumenAuditoria(filas, anomalias);
  const doc = `# Auditoría de precios de Tangol (ModoTest) · ${now.toISOString().slice(0, 16)} UTC\n\nTours: ${tours.join(", ")} · anticipación mínima ${desde} días · ${peticiones} peticiones a Tangol.\n\n${tabla}\n\n${res.texto}\n`;
  writeFileSync(salida, doc);
  console.log(`\n${doc}`);
  if (fatal) { console.log(`::error::${fatal}`); process.exit(2); }
  process.exit(res.verde ? 0 : 1);
}
main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
