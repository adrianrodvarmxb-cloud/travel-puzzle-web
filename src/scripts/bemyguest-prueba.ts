/**
 * REQ-11564 (cita REQ-1337) · Prueba de la primera etapa de BeMyGuest en su servidor de DEMOSTRACIÓN: autenticación →
 * productos → tipos de producto → calendario de precios, con el mapeo a nuestro catálogo. No reserva.
 * No imprime la clave ni precios (el repo y sus registros son públicos).
 * Uso: BEMYGUEST_API_KEY=… npx tsx src/scripts/bemyguest-prueba.ts
 */
import { z } from "zod";
import { createBemyguestApi } from "../bemyguest/api";
import { productosDeLista, salidasDelCalendario } from "../bemyguest/lib/mapeo";

const tiposSchema = z.object({ data: z.array(z.object({ uuid: z.string() })) });

async function main() {
  const api = createBemyguestApi({ apiKey: process.env.BEMYGUEST_API_KEY ?? "", fetch });
  await api.config();
  console.log("1. Autenticación OK (GET /v2/config)");
  const productos = productosDeLista(await api.productos());
  console.log("2. Productos mapeados:", productos.length, productos.slice(0, 3).map((p) => `${p.title} [${p.tipo}]`));
  const desde = new Date(Date.now() + 14 * 864e5).toISOString().slice(0, 10);
  const hasta = new Date(Date.now() + 28 * 864e5).toISOString().slice(0, 10);
  for (const p of productos.slice(0, 3)) {
    const t = (await api.tiposDeProducto(p.externalId)) as Record<string, unknown>;
    const tipos = tiposSchema.safeParse(t.success ?? t.Success);
    const tipo = tipos.success ? tipos.data.data[0]?.uuid : undefined;
    if (!tipo) continue;
    const salidas = salidasDelCalendario(await api.calendario(tipo, desde, hasta));
    console.log(`3. ${p.title}: ${salidas.length} salida(s) con lugares entre ${desde} y ${hasta}; categorías`, [...new Set(salidas.flatMap((s) => Object.keys(s.categorias)))]);
    if (salidas.length) return;
  }
  throw new Error("Ningún producto de los primeros 3 tiene salidas con lugares");
}

main().catch((e) => {
  console.error("FALLÓ:", (e as Error).message);
  process.exit(1);
});
