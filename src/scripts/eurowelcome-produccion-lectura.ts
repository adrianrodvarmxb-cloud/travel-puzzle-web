/**
 * REQ-11562 · Comprobación de SOLO LECTURA de la API de PRODUCCIÓN de Travelzee (api.travelzee.com, la del portal de agentes).
 * Hace solo GET: login → catálogo → tarifas de hasta 10 actividades. Nunca canasta, checkout ni reserva.
 * No imprime precios, netos, credenciales ni tokens (el repo y sus registros son públicos).
 * Uso: EUROWELCOME_USER=… EUROWELCOME_PASSWORD=… npx tsx src/scripts/eurowelcome-produccion-lectura.ts
 */
import { z } from "zod";
import { createTravelzeeApi, TRAVELZEE_DEV_BASE, TRAVELZEE_PROD_BASE } from "../eurowelcome/api";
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

async function main() {
  try {
    await probar(TRAVELZEE_DEV_BASE);
  } catch (e) {
    console.log(`${TRAVELZEE_DEV_BASE}: ${(e as Error).message}`);
  }
  const { api, aprobadas } = await probar(TRAVELZEE_PROD_BASE);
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
  // Forma (sin valores) de la primera tarifa de la primera actividad, para ajustar el esquema a la respuesta real.
  if (aprobadas[0]) {
    const r0 = ((await api.tarifas(aprobadas[0].url)) as { data?: Record<string, unknown> & { rates?: Record<string, unknown>[] } }).data;
    const forma = (o: Record<string, unknown> | undefined) => Object.fromEntries(Object.entries(o ?? {}).map(([k, v]) => [k, v === null ? "null" : Array.isArray(v) ? "array" : typeof v === "object" ? Object.fromEntries(Object.entries(v as object).map(([k2, v2]) => [k2, v2 === null ? "null" : typeof v2])) : typeof v]));
    console.log("Forma de data:", JSON.stringify(forma(r0)));
    const a0 = ((await api.actividades()) as { data?: Record<string, unknown>[] }).data?.[0];
    console.log("Forma de una actividad:", JSON.stringify(forma(a0)));
    const tipos = ((await api.actividades()) as { data?: { activity_type?: string; country?: string; currency?: string }[] }).data ?? [];
    const cuenta = (k: "activity_type" | "country" | "currency") => JSON.stringify(tipos.reduce<Record<string, number>>((m, x) => ((m[String(x[k])] = (m[String(x[k])] ?? 0) + 1), m), {}));
    console.log("Tipos:", cuenta("activity_type"), "· Países:", cuenta("country"), "· Monedas:", cuenta("currency"));
    console.log("Forma de una tarifa:", JSON.stringify(forma(r0?.rates?.[0])));
  }
  console.log(`PRODUCCIÓN: ${conSalidas} de ${Math.min(10, aprobadas.length)} actividades con salidas vigentes. Solo lectura; no se reservó nada.`);
}

main().catch((e) => {
  console.error("FALLÓ:", (e as Error).message);
  process.exit(1);
});
