/**
 * REQ-11533: simuladores del staging de la prueba de carga de reservas y cobros (como los referentes: nada contra el
 * sistema real). Un solo puerto local con: la pasarela (/freetour y /tangol), la API de partners de FREETOUR
 * (/partnersAPI), Banxico (/SieAPIRest) y el subconjunto de la API de Stripe que usa el sitio (/v1). Latencias parecidas a las reales y una
 * tasa de fallos configurable. GET /__stats da los conteos para cuadrar reservas contra cobros.
 * Uso: `npx tsx src/scripts/staging-carga/simuladores.ts [puerto] [tasa-fallos]`.
 */
import { createServer } from "node:http";

const puerto = Number(process.argv[2] ?? 3900);
const tasaFallos = Number(process.argv[3] ?? 0);
const LAT = { freetourApi: 350, pasarela: 800, stripe: 250, tangol: 900 };

const stats = { llamadas: {} as Record<string, number>, reservas: [] as string[], anuladas: [] as string[], pagosProveedor: [] as string[], sesionesStripe: [] as string[], capturas: [] as string[], liberaciones: [] as string[], fallosInyectados: 0,
  // REQ-11533 (Tangol): MakeBooking por referencia nuestra (idempotencyKey); más de uno con la misma = reserva doble.
  tangolMakeBooking: {} as Record<string, number>, tangolConfirmadas: [] as string[], tangolAnuladas: [] as string[] };
const sesiones = new Map<string, { metadata: Record<string, string>; amount_total: number; payment_intent: string }>();
const contar = (k: string) => (stats.llamadas[k] = (stats.llamadas[k] ?? 0) + 1);
const dormir = (ms: number) => new Promise((r) => setTimeout(r, ms * (0.6 + Math.random() * 0.8)));
let n = 0;
const id = (p: string) => `${p}_${Date.now().toString(36)}${(++n).toString(36)}`;

// Evento de pago y evento gratis (forma de zFTEventDetail); 2 adultos = 600.
const evento = (eid: number) => ({
  id: eid, isAvailable: 1, minAdultsPerBooking: 1, availableAdultPlaces: 10000, availableChildrenPlaces: 10000, isPhoneRequired: 0,
  fullPricePerGroup: eid % 2 ? { "1": 300, "2": 600, "3": 900, "4": 1200 } : {},
  payableNowPricePerGroup: eid % 2 ? { "1": 300, "2": 600, "3": 900, "4": 1200 } : {}, isPartiallyPaid: 0,
  date: "2027-01-15 10:00:00", utcDate: "2027-01-15 16:00:00", language: "Spanish",
});

async function freetourOp(op: string, p: Record<string, any>) {
  await dormir(LAT.pasarela);
  if (op === "createBooking") {
    const ref = `9001-${Date.now()}-${++n}`;
    stats.reservas.push(ref);
    return { refNumber: ref, eventId: p.eventId, status: "confirmed", canBeCanceled: 1, canBeEdited: 1, createdAt: new Date().toISOString() };
  }
  if (op === "cancelBooking") { stats.anuladas.push(p.refNumber); return { refNumber: p.refNumber }; }
  if (op === "createPayment") { stats.pagosProveedor.push(p.refNumber); const cs = id("cs_ft"); return { paymentUrl: `http://127.0.0.1:${puerto}/pago/${cs}`, checkoutSessionId: cs, createdAt: new Date().toISOString(), expiresAt: new Date(Date.now() + 3600e3).toISOString() }; }
  if (op === "getBooking") return { refNumber: p.refNumber, eventId: 1, status: "confirmed", canBeCanceled: 1, canBeEdited: 1, createdAt: "" };
  if (op === "getPaymentStatus") return { refNumber: "", paymentStatus: 1 };
  return null;
}

// Tangol por la pasarela (cuerpo de Tangol tal cual, sin envolver). Forma de las respuestas reales del 12-12-2026
// (tour 48042, opción 59269, servicio 456420, OX2517; memoria tangol-reservas-modotest): tarifa adulto USD 15.
const TARIFA = { ADU: 15, CHD: 10, INF: 0 } as Record<string, number>;
const confirmacionPorRef = new Map<string, string>();
async function tangolOp(op: string, p: Record<string, any>) {
  await dormir(LAT.tangol);
  if (op === "getTourRates") return {
    TourId: Number(p.tourId), Currency: "USD", MinRate: 15,
    ListTourOption: [{ Code: "59269", Description: "RECOLETA WALKING TOUR", MinRate: 15, StartTime: "15:30", HoursBooking: 48, HoursCancelation: 48, OperationDays: "SSSSSSN" }],
    ListTourRate: [{ TourId: 456420, TourOption: "59269", TourOptionDesc: "RECOLETA WALKING TOUR", Currency: "USD", PaxFrom: 1, PaxTo: 20, RackRateAdu: 15, RackRateChd: 10, RackRateInf: 0, ValidFrom: "2026-12-01T00:00:00", ValidTo: "2027-03-31T00:00:00" }],
    ListBlackDate: [],
  };
  if (op === "makeBooking") {
    const ref = String(p.idempotencyKey);
    stats.tangolMakeBooking[ref] = (stats.tangolMakeBooking[ref] ?? 0) + 1;
    let conf = confirmacionPorRef.get(ref); // la pasarela deduplica por idempotencyKey (gateway/lib/dedupe.js)
    if (!conf) { conf = `OX${9000 + confirmacionPorRef.size}`; confirmacionPorRef.set(ref, conf); stats.tangolConfirmadas.push(ref); }
    const total = (p.travellers ?? []).reduce((a: number, t: { ageBand: string }) => a + (TARIFA[t.ageBand] ?? 0), 0);
    return { RequestStatus: { Status: 0 }, BookingReference: ref, BookingConfirmation: conf, Currency: "USD", TotalRackAmount: total, ModoTest: p.modoTest !== false, listTourBookingResponse: [] };
  }
  if (op === "getBookingDetails") {
    const ref = String(p.bookingReference ?? "");
    const conf = confirmacionPorRef.get(ref);
    return conf ? { RequestStatus: { Status: 0 }, BookingReference: ref, BookingConfirmation: conf, Status: "0", Currency: "USD" } : { RequestStatus: { Status: 1, Error: { ErrorCode: "04", ErrorMessage: "Booking not found" } } };
  }
  if (op === "cancelBooking") { stats.tangolAnuladas.push(String(p.bookingReference)); return { RequestStatus: { Status: 0 }, BookingConfirmation: p.bookingConfirmation, TotalCancelAmount: 0, Currency: "USD", ModoTest: false }; }
  return null;
}

async function stripe(ruta: string, form: URLSearchParams) {
  await dormir(LAT.stripe);
  if (ruta === "/v1/checkout/sessions") {
    const s = id("cs_test"), pi = id("pi_test");
    const metadata = Object.fromEntries([...form].filter(([k]) => k.startsWith("metadata[")).map(([k, v]) => [k.slice(9, -1), v]));
    const amount_total = Number(form.get("line_items[0][price_data][unit_amount]") ?? 0) * Number(form.get("line_items[0][quantity]") ?? 1);
    stats.sesionesStripe.push(s); sesiones.set(s, { metadata, amount_total, payment_intent: pi });
    return { id: s, url: `https://checkout.stripe.com/c/pay/${s}` /* forma real: el sitio solo redirige a checkout.stripe.com (safeCheckoutUrl) */, payment_intent: pi, metadata };
  }
  let m = /^\/v1\/payment_intents\/([^/]+)\/capture$/.exec(ruta);
  if (m) { stats.capturas.push(m[1]); return { id: m[1], status: "succeeded", amount_received: Number(form.get("amount_to_capture") ?? 0) }; }
  m = /^\/v1\/payment_intents\/([^/]+)\/cancel$/.exec(ruta);
  if (m) { stats.liberaciones.push(m[1]); return { id: m[1], status: "canceled" }; }
  m = /^\/v1\/checkout\/sessions\/([^/]+)\/expire$/.exec(ruta);
  if (m) return { id: m[1], status: "expired" };
  if (ruta === "/v1/refunds") return { id: id("re_test"), status: "succeeded" };
  return null;
}

createServer(async (req, res) => {
  const cuerpo = await new Promise<string>((r) => { let b = ""; req.on("data", (c) => (b += c)); req.on("end", () => r(b)); });
  const url = new URL(req.url ?? "/", `http://127.0.0.1:${puerto}`);
  const responder = (status: number, json: unknown) => { res.writeHead(status, { "content-type": "application/json" }); res.end(JSON.stringify(json)); };
  try {
    if (url.pathname === "/__stats") return responder(200, stats);
    // Lo que Stripe mandaría en el aviso de esa sesión (el script de carga firma el webhook con esto).
    if (url.pathname.startsWith("/__sesion/")) { const x = sesiones.get(url.pathname.slice(10)); return x ? responder(200, x) : responder(404, {}); }
    if (tasaFallos > 0 && url.pathname !== "/partnersAPI/v.2.0/login" && Math.random() < tasaFallos) { stats.fallosInyectados++; return responder(503, { error: "fallo inyectado" }); }
    if (url.pathname === "/freetour") {
      const { op, payload } = JSON.parse(cuerpo || "{}");
      contar(`pasarela:freetour:${op}`);
      const data = await freetourOp(op, payload ?? {});
      return data ? responder(200, { data }) : responder(400, { error: "operación no simulada" });
    }
    // Tipo de cambio FIX de Banxico (forma real de la SIE API; ver src/trips/fx.test.ts).
    if (url.pathname.startsWith("/SieAPIRest/")) { contar("banxico"); return responder(200, { bmx: { series: [{ idSerie: "SF43718", datos: [{ fecha: "18/12/2026", dato: "18.0000" }] }, { idSerie: "SF46410", datos: [{ fecha: "18/12/2026", dato: "21.0000" }] }] } }); }
    if (url.pathname === "/tangol") {
      const { op, payload } = JSON.parse(cuerpo || "{}");
      contar(`pasarela:tangol:${op}`);
      const data = await tangolOp(op, payload ?? {});
      return data ? responder(200, data) : responder(400, { error: "operación no simulada" });
    }
    if (url.pathname.startsWith("/partnersAPI/")) {
      contar(`freetour-api:${req.method} ${url.pathname.replace(/\d+/g, "{n}")}`);
      await dormir(LAT.freetourApi);
      if (url.pathname.endsWith("/login")) return responder(200, { data: { token: { accessToken: "tok-staging" } } });
      let m = /\/events?\/(\d+)$/.exec(url.pathname);
      if (m) return responder(200, { data: evento(Number(m[1])) });
      m = /\/tours\/(\d+)\/events$/.exec(url.pathname);
      if (m) return responder(200, { data: [1001, 1002, 1003].map(evento) });
      return responder(404, { error: "no simulado" });
    }
    if (url.pathname.startsWith("/v1/")) {
      contar(`stripe:${req.method} ${url.pathname.replace(/(cs|pi)_[a-z0-9_]+/g, "{id}")}`);
      const data = await stripe(url.pathname, new URLSearchParams(cuerpo));
      return data ? responder(200, data) : responder(404, { error: { message: "no simulado" } });
    }
    responder(404, { error: "no simulado" });
  } catch (e) {
    responder(500, { error: (e as Error).message });
  }
}).listen(puerto, "127.0.0.1", () => console.log(`simuladores en http://127.0.0.1:${puerto} (fallos ${tasaFallos * 100} %)`));
