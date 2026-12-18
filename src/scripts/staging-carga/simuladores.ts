/**
 * REQ-11533: simuladores del staging de la prueba de carga de reservas y cobros (como los referentes: nada contra el
 * sistema real). Un solo puerto local con: la pasarela (/freetour y /tangol), la API de partners de FREETOUR
 * (/partnersAPI) y el subconjunto de la API de Stripe que usa el sitio (/v1). Latencias parecidas a las reales y una
 * tasa de fallos configurable. GET /__stats da los conteos para cuadrar reservas contra cobros.
 * Uso: `npx tsx src/scripts/staging-carga/simuladores.ts [puerto] [tasa-fallos]`.
 */
import { createServer } from "node:http";

const puerto = Number(process.argv[2] ?? 3900);
const tasaFallos = Number(process.argv[3] ?? 0);
const LAT = { freetourApi: 350, pasarela: 800, stripe: 250, tangol: 900 };

const stats = { llamadas: {} as Record<string, number>, reservas: [] as string[], anuladas: [] as string[], pagosProveedor: [] as string[], sesionesStripe: [] as string[], capturas: [] as string[], liberaciones: [] as string[], fallosInyectados: 0 };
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

async function stripe(ruta: string, form: URLSearchParams) {
  await dormir(LAT.stripe);
  if (ruta === "/v1/checkout/sessions") { const s = id("cs_test"); stats.sesionesStripe.push(s); return { id: s, url: `http://127.0.0.1:${puerto}/checkout/${s}`, payment_intent: id("pi_test"), metadata: Object.fromEntries([...form].filter(([k]) => k.startsWith("metadata["))) }; }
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
    if (tasaFallos > 0 && url.pathname !== "/partnersAPI/v.2.0/login" && Math.random() < tasaFallos) { stats.fallosInyectados++; return responder(503, { error: "fallo inyectado" }); }
    if (url.pathname === "/freetour") {
      const { op, payload } = JSON.parse(cuerpo || "{}");
      contar(`pasarela:freetour:${op}`);
      const data = await freetourOp(op, payload ?? {});
      return data ? responder(200, { data }) : responder(400, { error: "operación no simulada" });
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
