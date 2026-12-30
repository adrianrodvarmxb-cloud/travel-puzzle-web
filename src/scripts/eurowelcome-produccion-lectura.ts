/**
 * REQ-11562 · Comprobación de SOLO LECTURA de la API de PRODUCCIÓN de Travelzee (api.travelzee.com, la del portal de agentes).
 * Hace solo GET: login → catálogo → tarifas de hasta 10 actividades. Nunca canasta, checkout ni reserva.
 * No imprime precios, netos, credenciales ni tokens (el repo y sus registros son públicos).
 * Uso: EUROWELCOME_USER=… EUROWELCOME_PASSWORD=… npx tsx src/scripts/eurowelcome-produccion-lectura.ts
 */
import { z } from "zod";
import { createTravelzeeApi, TRAVELZEE_DEV_BASE, TRAVELZEE_PROD_BASE } from "../eurowelcome/api";
import { leerCatalogo } from "../eurowelcome/lib/catalogo";
import { leerDetalle } from "../eurowelcome/lib/detalle";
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
  // REQ-12455, detalle (paso 2): solo conteos de lo que se pudo leer, sin textos ni precios del proveedor.
  for (const act of aprobadas.slice(0, 10)) {
    const d = leerDetalle(await api.detalle(act.url));
    console.log(d
      ? `   detalle ${act.url}: ${d.itinerario.length} días · ${d.fotos.length} fotos · ${d.incluye.length} incluye · ${d.noIncluye.length} no incluye · ${d.cancelacion.length} líneas de cancelación · ${d.recogidas.length} recogidas · ${d.hoteles.length} hoteles`
      : `   detalle ${act.url}: no se pudo leer`);
  }
  console.log(`PRODUCCIÓN: ${conSalidas} de ${Math.min(10, aprobadas.length)} actividades con salidas vigentes. Solo lectura; no se reservó nada.`);
}

main().catch((e) => {
  console.error("FALLÓ:", (e as Error).message);
  process.exit(1);
});
