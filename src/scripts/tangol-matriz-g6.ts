// REQ-10570 / REQ-11150: corre la matriz G6 de reservas de Tangol contra la pasarela real, SIEMPRE en ModoTest.
// Uso (en el workflow «Matriz G6 de Tangol»): npx tsx src/scripts/tangol-matriz-g6.ts <tourId>
// Nunca pide reservas reales (deja el ModoTest por omisión de la pasarela). Si Tangol responde que una reserva no fue de prueba, la cancela y se detiene (salida 2).
// Cada reserva confirmada se cancela al final de su caso. No imprime credenciales ni netos.
import { createTangolApi } from "@/tangol/api";
import { tangolRatesRequest } from "@/tangol/lib/rates-request";
import { tangolCalendar, tangolDateOptions } from "@/booking/lib/tangol-steps";
import { evaluarCaso, planMatriz, primerDiaOfrecido, rechazoDeTangol } from "@/tangol/lib/matriz-g6";

const tourId = Number(process.argv[2]);
const { GATEWAY_URL, GATEWAY_SECRET } = process.env;
// REQ-11160: tipo opcional (TourType 0–4); sin él, la carga manda 4 (OPTION) como hasta hoy.
const tipoArg = process.argv[3];
const tipo = tipoArg === undefined || tipoArg === "" ? undefined : Number(tipoArg);
const opcionArg = process.argv[4];
// REQ-11161: «tour» = ID del catálogo en TourOption y el código de la opción en TourOptionCode.
const opcion = opcionArg === "ambos" || opcionArg === "opcion" || opcionArg === "descripcion" || opcionArg === "tour" || opcionArg === "vacio" ? opcionArg : "codigo";
const conHora = process.argv[10] === "si"; // REQ-11161
// REQ-11161: qué va en TourId. «tarifa» = el TourId que trae cada fila de ListTourRate (ID interno del servicio, ≠ ID del catálogo).
const idReserva = process.argv[11] === "opcion" ? "opcion" : process.argv[11] === "tarifa" ? "tarifa" : "tour";
const idDeTarifa = new Map<string, number>();
// REQ-11161: lugares de salida (ListLocations de cada opción) y modo de PickUpLocation: no, id (PlaceId) o nombre (PlaceName).
const lugares = new Map<string, { PlaceId?: string; PlaceName?: string; RelationType?: number }[]>();
// REQ-11161: ResellerId del formato Tangol (argv 17); por omisión «TP». Solo letras y números.
const resellerArg = /^[A-Za-z0-9]{1,30}$/.test(process.argv[17] ?? "") ? (process.argv[17] as string) : "TP";
// REQ-11161: «hotel» = PickUpLocation literal «TravelerHotel», como el ejemplo de Hernán (11-12-2026).
const recogidaArg = ["id", "nombre", "hotel"].includes(process.argv[14] ?? "") ? (process.argv[14] as "id" | "nombre" | "hotel") : "no";
// REQ-11161: LanguageCode y Currency de la reserva (texto corto); vacíos = «ESP» y «USD».
const idioma = process.argv[5] || undefined;
const moneda = process.argv[6] || undefined;
// REQ-11161: «hoy» pone la fecha de hoy en QuotationDate; el idioma del tour es TourLanguage 0–6.
const cotizacionArg = process.argv[7] || "";
const idiomaTourArg = process.argv[8] || "";
const idiomaTour = idiomaTourArg === "" ? undefined : Number(idiomaTourArg);
// REQ-11161: «fecha» pone en QuotationDate la misma fecha del tour.
const paxIn = process.argv[9] === "sgl" ? "sgl" : process.argv[9] === "dbl" ? "dbl" : process.argv[9] === "none" ? "none" : undefined;
const monedaTour = process.argv[12] === "0" ? 0 : 1;
const viajerosCompletos = process.argv[13] === "si"; // REQ-11161
// REQ-11161: «formato» tangol = como el ejemplo de Hernán (11-12-2026): fechas con −03:00, ResellerId, SupplierId «0», Timestamp, PickUpLocation del hotel.
const formatoTangol = process.argv[16] === "tangol"; // REQ-11161: Currency del tour (0 ARS, 1 USD)
// REQ-11161: «ahora» = fecha y hora actuales de Buenos Aires (UTC−3), como en el ejemplo de Tangol del 11-12-2026.
if (!["", "hoy", "no", "fecha", "ahora"].includes(cotizacionArg)) { console.error("cotizacion: hoy, ahora, fecha o no"); process.exit(1); }
if (idiomaTour !== undefined && !(Number.isInteger(idiomaTour) && idiomaTour >= 0 && idiomaTour <= 6)) { console.error("idiomaTour debe ser 0-6"); process.exit(1); }
if ([idioma, moneda].some((v) => v !== undefined && !/^[A-Za-z0-9]{1,10}$/.test(v))) { console.error("idioma y moneda: texto corto sin espacios"); process.exit(1); }
if (!Number.isInteger(tourId) || tourId <= 0) { console.error("Uso: tangol-matriz-g6.ts <tourId> [tipo 0-4] [codigo|ambos] [idioma] [moneda] [hoy|no] [idiomaTour 0-6]"); process.exit(1); }
if (tipo !== undefined && !(Number.isInteger(tipo) && tipo >= 0 && tipo <= 4)) { console.error("tipo debe ser 0-4"); process.exit(1); }
if (!GATEWAY_URL || !GATEWAY_SECRET) { console.error("Faltan GATEWAY_URL o GATEWAY_SECRET"); process.exit(1); }

// REQ-11150: todo dentro de main() (tsx compila a cjs en el runner y no acepta esperas sueltas).
async function main(): Promise<never> {
  // REQ-11161: diagnóstico. Imprime los campos que trae cada opción y tarifa de GetTourRates (sin netos, utilidad ni comisión).
  const onRaw = (op: string, _p: unknown, body: unknown) => {
    if (op !== "getTourRates" || !body || typeof body !== "object") return;
    const b = body as Record<string, unknown>;
    const oculto = /net|util|comis|commission|cost/i;
    const limpio = (x: unknown) => Object.fromEntries(Object.entries((x ?? {}) as Record<string, unknown>).filter(([k, v]) => !oculto.test(k) && (v === null || typeof v !== "object")));
    console.log(`GetTourRates · campos del tour: ${Object.keys(b).filter((k) => !oculto.test(k)).join(", ")}`);
    for (const o of (Array.isArray(b.ListTourOption) ? b.ListTourOption : []).slice(0, 3)) console.log(`  opción: ${JSON.stringify(limpio(o))}`);
    for (const o of (Array.isArray(b.ListTourOption) ? b.ListTourOption : []) as Record<string, unknown>[]) {
      const ls = Array.isArray(o?.ListLocations) ? (o.ListLocations as { PlaceId?: string; PlaceName?: string; RelationType?: number }[]) : [];
      if (typeof o?.Code === "string" && !lugares.has(o.Code)) lugares.set(o.Code, ls);
      if (typeof o?.Code === "string") console.log(`  lugares de la opción ${o.Code}: ${JSON.stringify(ls.slice(0, 5).map((l) => ({ PlaceId: l.PlaceId, PlaceName: l.PlaceName, RelationType: l.RelationType })))}`);
    }
    console.log(`  encabezado: ${JSON.stringify({ ...limpio(b), HtmlRates: typeof b.HtmlRates === "string" ? `${b.HtmlRates.length} caracteres` : b.HtmlRates })}`);
    for (const r of (Array.isArray(b.ListTourRate) ? b.ListTourRate : []) as Record<string, unknown>[]) if (typeof r?.TourOption === "string" && typeof r?.TourId === "number" && !idDeTarifa.has(r.TourOption)) idDeTarifa.set(r.TourOption, r.TourId);
    for (const r of (Array.isArray(b.ListTourRate) ? b.ListTourRate : []).slice(0, 8)) console.log(`  tarifa: ${JSON.stringify(limpio(r))}`);
    for (const x of (Array.isArray(b.ListBlackDate) ? b.ListBlackDate : []).slice(0, 3)) console.log(`  bloqueo: ${JSON.stringify(limpio(x))}`);
  };
  const api = createTangolApi({ config: { gatewayUrl: GATEWAY_URL!, secret: GATEWAY_SECRET! }, fetch, onRaw });
  const now = new Date();
  const rates = await api.getTourRates(tangolRatesRequest({ TANGOL_LANGUAGE_CODE: process.env.TANGOL_LANGUAGE_CODE, TANGOL_CURRENCY_CODE: process.env.TANGOL_CURRENCY_CODE }, tourId));
  // REQ-11161: «desde» = días mínimos de anticipación para elegir la fecha (por omisión, el primer día ofrecido).
  const desde = Math.max(0, Math.min(150, Number(process.argv[15] ?? "0") || 0));
  const cal = tangolCalendar(rates, { today: now.toISOString().slice(0, 10), now, months: 6 });
  const limite = new Date(now.getTime() + desde * 864e5).toISOString().slice(0, 10);
  const date = primerDiaOfrecido(cal && desde ? { ...cal, months: cal.months.map((m) => ({ ...m, days: m.days.filter((d) => d.date >= limite) })) } : cal);
  if (!date) { console.log(`[ROJO] tour ${tourId}: sin días ofrecidos en 6 meses; elige otro tour.`); process.exit(1); }
  const option = tangolDateOptions(rates, date, { now })[0];
  if (!option) { console.log(`[ROJO] tour ${tourId}: el ${date} no tiene opción.`); process.exit(1); }

  const idServicio = idReserva === "tarifa" ? idDeTarifa.get(option.code) : undefined;
  if (idReserva === "tarifa" && !idServicio) { console.log(`[ROJO] la tarifa de la opción ${option.code} no trae TourId.`); process.exit(1); }
  // REQ-11161: diagnóstico. ¿Qué devuelve GetTourRates con el ID interno de la tarifa?
  if (idServicio) await api.getTourRates(tangolRatesRequest({ TANGOL_LANGUAGE_CODE: process.env.TANGOL_LANGUAGE_CODE, TANGOL_CURRENCY_CODE: process.env.TANGOL_CURRENCY_CODE }, idServicio)).then((x) => console.log(`GetTourRates(${idServicio}): ${x.options.length} opciones, ${x.rates.length} tarifas`)).catch((e) => console.log(`GetTourRates(${idServicio}): ${e instanceof Error ? e.message.slice(0, 200) : "error"}`));
  const lugar = (lugares.get(option.code) ?? [])[0];
  const recogida = recogidaArg === "hotel" ? { lugar: "TravelerHotel", hora: undefined } : recogidaArg !== "no" && lugar ? { lugar: String(recogidaArg === "id" ? lugar.PlaceId ?? "" : lugar.PlaceName ?? "").slice(0, 200), hora: option.startTime ? option.startTime.slice(0, 5) : undefined } : undefined;
  if ((recogidaArg === "id" || recogidaArg === "nombre") && !lugar) console.log(`(la opción ${option.code} no trae lugares de salida)`);
  const ref = `MATRIZ-${now.toISOString().slice(0, 16).replace(/\D/g, "")}`;
  const fechaNoOfrecida = new Date(now.getTime() + 600 * 864e5).toISOString().slice(0, 10);
  console.log(`Tour ${tourId} · tipo ${tipo ?? 4} · idioma ${idioma ?? "ESP"} · moneda ${moneda ?? "USD"} · cotización ${cotizacionArg || "no"} · idioma del tour ${idiomaTour ?? 2} · adultos en ${paxIn ?? "dbl"} · moneda del tour ${monedaTour} · viajeros ${viajerosCompletos ? "completos" : "solo nombre"} · formato ${formatoTangol ? "Tangol" : "propio"} · recogida ${recogida ? `${recogida.lugar} ${recogida.hora ?? ""}` : "no"} · TourId = ${idReserva}${idServicio ? ` (${idServicio})` : ""} · opción en ${opcion} · hora ${conHora ? option.startTime ?? "sin hora" : "no"} · fecha ${date} · opción ${option.code} · ref ${ref}`);
  let fallas = 0;
  for (const c of planMatriz({ tourId: idServicio ?? tourId, date, optionCode: option.code, fechaNoOfrecida, ref, tipo, opcion: opcion === "tour" ? "descripcion" : opcion, descripcion: opcion === "tour" ? String(tourId) : option.name, idReserva: idReserva === "opcion" ? "opcion" : "tour", hora: conHora && option.startTime ? option.startTime.slice(0, 5) : undefined, idioma, moneda, idiomaTour, paxIn, monedaTour, viajerosCompletos, recogida, formatoTangol: formatoTangol ? { offset: "-03:00", resellerId: resellerArg, supplierId: "0", externalReference: ref, timestamp: `${new Date(now.getTime() - 3 * 3600e3).toISOString().slice(0, 19)}-03:00` } : undefined, cotizacion: cotizacionArg === "ahora" ? new Date(now.getTime() - 3 * 3600e3).toISOString().slice(0, 19) + (formatoTangol ? "-03:00" : "") : cotizacionArg === "hoy" ? now.toISOString().slice(0, 10) : cotizacionArg === "fecha" ? date : undefined })) {
    let r;
    try { r = await api.makeBooking(c.input); } catch (e) {
      if (c.espera === "rejected" && e instanceof Error && rechazoDeTangol(e.message)) { console.log(`[VERDE] ${c.nombre}: Tangol la rechazó (${e.message})`); continue; }
      console.log(`[ROJO] ${c.nombre}: error de la pasarela (${e instanceof Error ? e.message : "?"})`); fallas++; continue; }
    const v = evaluarCaso(c.espera, r);
    if (r.outcome === "confirmed" && r.bookingConfirmation) {
      const k = await api.cancelBooking({ bookingReference: c.input.bookingReference, bookingConfirmation: r.bookingConfirmation, currency: "USD", modoTest: true }).catch(() => null);
      console.log(`   cancelación de ${c.nombre} (${r.bookingConfirmation}): ${k?.outcome ?? "sin respuesta"}${k?.error ? ` (${k.error.code ?? ""} ${k.error.message ?? ""})` : ""}${k?.modoTest === false ? " (NO fue ModoTest)" : ""}`); // REQ-11301
      // REQ-11150: en ModoTest Tangol devuelve un código fijo que no se puede cancelar (08); la cancelación se verificó en real (OX2517, OX2518).
      if (k?.outcome === "rejected" && r.modoTest === true && Number(k.error?.code) === 8) console.log("   [AVISO] ModoTest no cancela: no quedó ninguna reserva que cancelar");
      else if (k?.outcome !== "canceled") fallas++;
    }
    console.log(`${v.ok ? "[VERDE]" : "[ROJO]"} ${c.nombre}: esperaba ${c.espera}, salió ${r.outcome}${r.bookingConfirmation ? ` ${r.bookingConfirmation}` : ""}${r.error ? ` (${r.error.code ?? ""} ${r.error.message ?? ""})` : ""} · ModoTest=${r.modoTest}`);
    if (v.fatal) { console.log("[ROJO] Tangol respondió que NO fue ModoTest: se detiene la matriz."); process.exit(2); }
    if (!v.ok) fallas++;
  }
  console.log(fallas ? `**Resultado: ROJO (${fallas} fallas)**` : "**Resultado: VERDE**");
  process.exit(fallas ? 1 : 0);
}
void main();
