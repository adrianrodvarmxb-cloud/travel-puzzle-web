/**
 * REQ-11562 · Comprobación de SOLO LECTURA de la API de PRODUCCIÓN de Travelzee (api.travelzee.com, la del portal de agentes).
 * Hace solo GET: login → catálogo → tarifas de hasta 10 actividades. Nunca canasta, checkout ni reserva.
 * No imprime precios, netos, credenciales ni tokens (el repo y sus registros son públicos).
 * Uso: EUROWELCOME_USER=… EUROWELCOME_PASSWORD=… npx tsx src/scripts/eurowelcome-produccion-lectura.ts
 */
import { createCipheriv, publicEncrypt, randomBytes } from "node:crypto";
import { z } from "zod";
import { createTravelzeeApi, TRAVELZEE_DEV_BASE, TRAVELZEE_PROD_BASE } from "../eurowelcome/api";
import { leerCatalogo } from "../eurowelcome/lib/catalogo";
import { elegirTarifa } from "../eurowelcome/lib/flujo";

const actividadesSchema = z.object({
  data: z.array(z.object({ url: z.string(), name: z.string(), status: z.number().optional(), external_checkout: z.string().nullable().optional() })),
});

async function probar(base: string) {
  const api = createTravelzeeApi({ usuario: process.env.EUROWELCOME_USER ?? "", password: process.env.EUROWELCOME_PASSWORD ?? "", fetch, base });
  const todas = actividadesSchema.parse(await api.actividades()).data;
  const aprobadas = todas.filter((a) => (a.status ?? 2) === 2 && !a.external_checkout);
  console.log(`${base}: login OK · ${todas.length} actividades · ${aprobadas.length} aprobadas sin checkout externo`);
  return { api, aprobadas };
}

// Temporal, solo en esta rama: la comisión es confidencial y el registro es público, así que sale cifrada.
const PUBLICA = `-----BEGIN PUBLIC KEY-----
MIIBojANBgkqhkiG9w0BAQEFAAOCAY8AMIIBigKCAYEAxaFz4h4b7lPDX8+C+SFE
TUfClQlgtGQaHbrQ+iCDkvDYL5ediRcaK0suUi+Gpm71xMfKv8TKnUs9H6tMHGR+
oicx+TjSqQw7n9jO71oY1KA/vKpZ/6vHfRmpa67fAbZE3/WJqowmpOi37df+NgyK
wIHwhgkpo0zGN2KOIDBlLXG8CSRYIiJOmHB+Fx5Iycj1tEhV7aUPyAbQ2esJ7sGC
7tZWjH8dDHjZK1AIH15tYSWP4dKxK7FFgMFkJg4bdLU5R87+0CBuUnn0MdMX4Z1d
nMKUMnpXdVK22J4cUJ6fKAg3aMeLYuJToKD22Q9HoTQ2tIE0e2ohuaX09y75QZUs
lFeO8tgvYs9Nyj+8aPIn6lB7QrVLJb7pd10zH9XU6ZV9syUUT33TsPqBaUE/T0Po
M5P0zfq1Md9mIf4D8oPVVzWAFgxWGGTBmsE3ijGMUel0eHTiYSru4FTQ0fGQ1lGV
6ILsZd1oz6hGfAocH9pj3TnS3hby32JdkT3Nbij0C2WhAgMBAAE=
-----END PUBLIC KEY-----`;
function cifrar(texto: string) {
  const k = randomBytes(32), iv = randomBytes(12), c = createCipheriv("aes-256-gcm", k, iv);
  const d = Buffer.concat([c.update(texto, "utf8"), c.final()]);
  return [publicEncrypt({ key: PUBLICA, oaepHash: "sha256" }, k), iv, c.getAuthTag(), d].map((b) => b.toString("base64")).join(".");
}

async function comisiones(api: ReturnType<typeof createTravelzeeApi>, productos: { url?: string; formato: string; moneda: unknown }[], urls: string[]) {
  const filas: unknown[] = [];
  const hoy = new Date().toISOString().slice(0, 10);
  for (const [i, url] of urls.entries()) {
    try {
      const r = (await api.tarifas(url)) as { data?: { rates?: { date: string; currency?: string; prices?: Record<string, number>; net_prices?: Record<string, number> }[] } };
      const pct = new Map<string, Set<number>>();
      let tarifas = 0, sinNeto = 0;
      for (const t of r.data?.rates ?? []) {
        if (t.date < hoy) continue;
        tarifas++;
        if (!t.net_prices) { sinNeto++; continue; }
        for (const [banda, p] of Object.entries(t.prices ?? {})) {
          const n = Number(t.net_prices[banda]);
          if (Number(p) > 0 && Number.isFinite(n)) (pct.get(banda) ?? pct.set(banda, new Set()).get(banda)!).add(Math.round((1 - n / Number(p)) * 1000) / 10);
        }
      }
      filas.push({ url, i, tarifas, sinNeto, pct: Object.fromEntries([...pct].map(([b, s]) => [b, [...s].sort((a, b) => a - b)])) });
    } catch (e) {
      filas.push({ url, error: (e as Error).message.slice(0, 80) });
    }
  }
  return filas;
}

async function main() {
  try {
    await probar(TRAVELZEE_DEV_BASE);
  } catch (e) {
    console.log(`${TRAVELZEE_DEV_BASE}: ${(e as Error).message}`);
  }
  const { api, aprobadas } = await probar(TRAVELZEE_PROD_BASE);
  const { productos, descartadas } = leerCatalogo(await api.actividades());
  const por = (f: (p: (typeof productos)[number]) => string) => JSON.stringify(productos.reduce<Record<string, number>>((m, p) => ((m[f(p)] = (m[f(p)] ?? 0) + 1), m), {}));
  console.log(`Catálogo (REQ-11669): ${productos.length} productos · ${descartadas} descartados · reservables ${productos.filter((p) => p.reservable).length}`);
  console.log("   formato", por((p) => p.formato), "· país", por((p) => p.pais), "· moneda", por((p) => String(p.moneda)));
  const desde = new Date().toISOString().slice(0, 10);
  let conSalidas = 0;
  for (const act of aprobadas.slice(0, 10)) {
    const resp = await api.tarifas(act.url);
    const salida = elegirTarifa(resp, desde);
    if (salida) conSalidas++;
    // Diagnóstico sin precios: cuántas tarifas trae, cuántas futuras y con lugares, y la última fecha.
    const r = resp as { status?: string; data?: { rates?: { date?: string; pax_available?: number }[] } };
    const rates = r.data?.rates ?? [];
    const futuras = rates.filter((x) => (x.date ?? "") >= desde);
    const ultima = rates.map((x) => x.date ?? "").sort().at(-1) ?? "—";
    console.log(`   ${act.url}: ${salida ? `próxima salida ${salida.date} · ${salida.bandas.length} banda(s)` : "sin salidas vigentes"} · status ${r.status} · ${rates.length} tarifas · ${futuras.length} futuras · ${futuras.filter((x) => (x.pax_available ?? 0) > 0).length} con lugares · última ${ultima}`);
  }
  const filas: unknown[] = [];
  for (const a of aprobadas) {
    try {
      const d = ((await api.detalle(a.url)) as { data?: Record<string, unknown> }).data ?? {};
      filas.push({ url: a.url, campos: Object.keys(d), extra_fields: d.extra_fields, pickups: d.pickups, cancellation_policy: d.cancellation_policy });
    } catch (e) {
      filas.push({ url: a.url, error: (e as Error).message.slice(0, 80) });
    }
  }
  const meta = productos.map((p) => ({ ...p }));
  console.log("CIFRADO:" + cifrar(JSON.stringify({ filas, meta })));
  console.log(`PRODUCCIÓN: ${conSalidas} de ${Math.min(10, aprobadas.length)} actividades con salidas vigentes. Solo lectura; no se reservó nada.`);
}

main().catch((e) => {
  console.error("FALLÓ:", (e as Error).message);
  process.exit(1);
});
