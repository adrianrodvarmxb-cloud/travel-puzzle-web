/**
 * REQ-11432 (solo lectura): ¿qué manda Tangol en `ListMonths`, `Popularity`, `TypeDesc` y `SubTypeDesc` del detalle?
 * Imprime solo valores de esos cuatro campos (meses, número, nombres de categoría) con su conteo: nunca tarifas,
 * netos ni textos del tour. No escribe nada. Sirve para decidir cómo mostrar la temporada sin inventarla.
 * Uso: GATEWAY_URL=… GATEWAY_SECRET=… npx tsx src/scripts/temporada-popularidad-tangol.ts [destinosPorPais=4]
 */
import { createTangolApi } from "@/tangol/api";

const { GATEWAY_URL, GATEWAY_SECRET } = process.env;
if (!GATEWAY_URL || !GATEWAY_SECRET) { console.error("Faltan GATEWAY_URL y GATEWAY_SECRET."); process.exit(1); }
const porPais = Number(process.argv[2] ?? "4") || 4;
const PAISES = ["AR", "BR", "CL", "PE", "CO", "UY", "EC", "MX"];

const cuenta = (m: Map<string, number>, k: string) => m.set(k, (m.get(k) ?? 0) + 1);
const top = (m: Map<string, number>, n = 40) => [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, n);

// REQ-11432
async function main() {
  const api = createTangolApi({ config: { gatewayUrl: GATEWAY_URL!, secret: GATEWAY_SECRET! }, fetch });
  const meses = new Map<string, number>();
  const listas = new Map<string, number>();
  const ejemplos = new Map<string, number[]>();
  const largos = new Map<string, number>();
  const categorias = new Map<string, number>();
  const pops: number[] = [];
  const popTipo = new Map<string, number>();
  let tours = 0;
  for (const pais of PAISES) {
    const dest = await api.getDestinations(pais);
    for (const d of dest.items.slice(0, porPais)) {
      const list = await api.getTourList({ destinationId: d.id, languageCode: 0, currency: 0, includeDetails: false });
      const ids = list.items.map((t) => t.tourId);
      for (let i = 0; i < ids.length; i += 20) {
        const det = await api.getTourDetailsList({ tourIds: ids.slice(i, i + 20), languageCode: "0", currency: "USD" });
        for (const raw of det as Record<string, unknown>[]) {
          tours++;
          const lm = Array.isArray(raw.ListMonths) ? raw.ListMonths.map(String) : null;
          cuenta(largos, lm ? String(lm.length) : `(${raw.ListMonths === null ? "null" : typeof raw.ListMonths})`);
          if (lm) { for (const m of lm) cuenta(meses, m); cuenta(listas, lm.join(",")); }
          // Ids de ejemplo por temporada (para revisar una ficha real con esa temporada).
          if (lm && lm.length < 12) { const k = lm.join(","); const e = ejemplos.get(k) ?? []; if (e.length < 3) ejemplos.set(k, [...e, Number(raw.TourId)]); }
          cuenta(categorias, `${raw.TypeCode}|${raw.SubTypeCode} → ${raw.TypeDesc} | ${raw.SubTypeDesc}`);
          cuenta(popTipo, typeof raw.Popularity);
          if (typeof raw.Popularity === "number") pops.push(raw.Popularity);
        }
      }
    }
  }
  pops.sort((a, b) => a - b);
  const q = (p: number) => pops[Math.min(pops.length - 1, Math.floor(p * pops.length))];
  const distintos = new Map<string, number>();
  for (const p of pops) cuenta(distintos, String(p));
  console.log(`Tours leídos: ${tours}`);
  console.log(`ListMonths, largo → tours: ${JSON.stringify(top(largos))}`);
  console.log(`ListMonths, mes → tours: ${JSON.stringify(top(meses, 60))}`);
  console.log(`ListMonths, lista completa → tours (top 25): ${JSON.stringify(top(listas, 25))}`);
  console.log(`Tours de ejemplo por temporada (TourId): ${JSON.stringify([...ejemplos.entries()].slice(0, 15))}`);
  console.log(`Popularity, tipo → tours: ${JSON.stringify(top(popTipo))}`);
  if (pops.length) console.log(`Popularity: min ${pops[0]}, p25 ${q(0.25)}, p50 ${q(0.5)}, p75 ${q(0.75)}, p90 ${q(0.9)}, max ${pops[pops.length - 1]}, distintos ${distintos.size}; top valores ${JSON.stringify(top(distintos, 25))}`);
  console.log(`Categoría (código → descripción) → tours: ${JSON.stringify(top(categorias, 60))}`);
}
main().catch((e) => { console.error(`No se pudo leer: ${(e as Error).message}`); process.exit(1); });
