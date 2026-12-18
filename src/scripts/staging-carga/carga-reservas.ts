/**
 * REQ-11533: carga de reservas y cobros contra el STAGING local (wrangler dev con D1 local + simuladores), nunca contra
 * producción. Cada visitante tiene su propia sesión (JWT firmado con el AUTH_SECRET del staging) y reserva un evento de
 * pago o uno gratis. Al final cuadra lo que vio el cliente, lo que registró el proveedor simulado y lo que quedó en D1.
 * Uso: `npx tsx src/scripts/staging-carga/carga-reservas.ts http://127.0.0.1:8787 http://127.0.0.1:3900 [rps...]`
 */
import { execFileSync } from "node:child_process";
import { encode } from "@auth/core/jwt";
import { resumir, type Muestra } from "../../ops/lib/carga";
import { cuadrarReservas, type ResultadoReserva } from "../../ops/lib/carga-reservas";

const [sitio, sim] = [process.argv[2] ?? "", process.argv[3] ?? ""];
if (!/^http:\/\/(127\.0\.0\.1|localhost)/.test(sitio)) throw new Error("Solo contra el staging local (http://127.0.0.1:…): nunca producción.");
const etapas = (process.argv.slice(4).map(Number).filter((x) => x > 0 && x <= 5).length ? process.argv.slice(4).map(Number) : [0.5, 1, 2]).map((rps) => ({ rps, s: 60 }));
const SECRET = process.env.AUTH_SECRET ?? "auth-secret-carga-local-0123456789abcdef";
const COOKIE = "authjs.session-token";
const CORRIDA = Date.now().toString(36); // correos únicos por corrida: sin choques con reservas de corridas anteriores

async function cookie(email: string) {
  const t = await encode({ token: { email, name: "Carga", sub: email }, secret: SECRET, salt: COOKIE });
  return `${COOKIE}=${t}`;
}

let k = 0;
async function reservar(): Promise<ResultadoReserva & { muestra: Muestra }> {
  const i = ++k, email = `carga-${CORRIDA}-${i}@example.com`, conPago = i % 2 === 1;
  const t0 = Date.now();
  try {
    const res = await fetch(`${sitio}/api/freetour/booking`, {
      method: "POST",
      headers: { "content-type": "application/json", cookie: await cookie(email) },
      body: JSON.stringify({ eventId: conPago ? 1001 : 1002, adults: 2, children: 0, price: conPago ? 600 : 0, idempotencyKey: `carga-${CORRIDA}-${i}`, contactIsAdult: true, customer: { email, firstName: "Carga", lastName: `Prueba ${i}`, phone: "5512345678" } }),
      signal: AbortSignal.timeout(30000),
    });
    const json = (await res.json().catch(() => ({}))) as { booking?: { refNumber?: string }; paymentUrl?: string };
    const ms = Date.now() - t0;
    return { status: res.status, ref: json.booking?.refNumber ?? null, conPago: !!json.paymentUrl, ms, muestra: { ruta: conPago ? "reserva de pago" : "reserva gratis", status: res.status, ms, d1Saturada: false } };
  } catch {
    const ms = Date.now() - t0;
    return { status: 0, ref: null, conPago, ms, muestra: { ruta: "sin respuesta", status: 0, ms, d1Saturada: false } };
  }
}

(async () => {
  const todos: (ResultadoReserva & { muestra: Muestra })[] = [];
  for (const e of etapas) {
    const t0 = Date.now(), pendientes: Promise<void>[] = [], de: typeof todos = [];
    while (Date.now() - t0 < e.s * 1000) {
      pendientes.push(reservar().then((r) => { de.push(r); todos.push(r); }));
      await new Promise((r) => setTimeout(r, 1000 / e.rps));
    }
    await Promise.all(pendientes);
    const r = resumir(de.map((x) => x.muestra), (Date.now() - t0) / 1000);
    console.log(`etapa ${e.rps} reservas/s: n=${r.n} p50=${r.p50} p95=${r.p95} p99=${r.p99} ms errores=${r.errores} (${(r.tasaError * 100).toFixed(2)} %)`);
  }
  const stats = (await (await fetch(`${sim}/__stats`)).json()) as { reservas: string[]; anuladas: string[]; pagosProveedor: string[]; llamadas: Record<string, number>; fallosInyectados: number };
  const filas = execFileSync("npx", ["wrangler", "d1", "execute", "DB", "--local", "--json", "--command", `SELECT refNumber, status FROM FreetourBooking WHERE email LIKE 'carga-${CORRIDA}-%'`], { encoding: "utf8" });
  const filasD1 = (JSON.parse(filas)[0]?.results ?? []) as { refNumber: string; status: string }[];
  const enBase = filasD1.map((x) => x.refNumber);
  console.log(`estados en D1: ${JSON.stringify(filasD1.reduce<Record<string, number>>((a, x) => ((a[x.status] = (a[x.status] ?? 0) + 1), a), {}))}`);
  const c = cuadrarReservas(todos, { reservasProveedor: stats.reservas, anuladas: stats.anuladas, pagosProveedor: stats.pagosProveedor }, enBase);
  const porStatus = todos.reduce<Record<number, number>>((a, x) => ((a[x.status] = (a[x.status] ?? 0) + 1), a), {});
  console.log(`respuestas por código: ${JSON.stringify(porStatus)}`);
  console.log(`proveedor simulado: ${stats.reservas.length} reservas, ${stats.anuladas.length} anuladas, ${stats.pagosProveedor.length} enlaces de pago, ${stats.fallosInyectados} fallos inyectados; filas en D1: ${enBase.length}`);
  console.log(`llamadas: ${JSON.stringify(stats.llamadas)}`);
  console.log(`CUADRE: confirmadas=${c.confirmadas} rechazadas=${c.rechazadas} errores=${c.errores} problemas=${c.problemas.length}`);
  for (const p of c.problemas.slice(0, 20)) console.log(`  PROBLEMA ${p}`);
  process.exit(c.problemas.length ? 1 : 0);
})();
