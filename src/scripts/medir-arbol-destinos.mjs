// REQ-10994 (INC-032): medición de memoria del árbol de destinos (`getDestinations`, llave `destinos?…&v=10`) con las
// proporciones reales de producción (agregados de D1 del 4-12-2026, sin contenido): 9,529 tours listados en 1,162 ciudades
// de 137 países, 279 viajes publicados, 119 guías de ciudad del repo (0.87 MB de JSON); texto por tarjeta ≈ 157 caracteres
// de fila + título es/en de 52.
// Uso: node --expose-gc src/scripts/medir-arbol-destinos.mjs
import { readFileSync } from "node:fs";
const TOURS = 9529, TRIPS = 279, CITIES = 1162, COUNTRIES = 137;
const heap = () => { global.gc(); return process.memoryUsage().heapUsed; };
const mb = (b) => (b / 1048576).toFixed(1) + " MB";
const guides = JSON.parse(readFileSync(new URL("../destinations/content/guias.json", import.meta.url), "utf8"));
const guideList = Array.isArray(guides) ? guides : Object.values(guides);
function card(i, kind) {
  const cityId = i % CITIES;
  return {
    id: kind === "own" ? `trip${i}` : `cm${String(i).padStart(22, "0")}`,
    href: `/destinos/pais-${i % COUNTRIES}/ciudad-${cityId}/tour-${i}-${"palabra-".repeat(6)}final`,
    title: `Tour ${i} ` + "palabra ".repeat(6), titleEn: `Tour ${i} ` + "word ".repeat(7),
    provider: "Civitatis", image: `https://cdn.example.com/img/${i}/${"a".repeat(32)}.jpg`, isFreeTour: i % 5 === 0,
    price: 25.5, currency: "EUR", rating: 4.7, reviews: 120, duration: "3 horas", kind, updatedAt: "2026-12-04T00:00:00.000Z",
    formato: "Tour", guiaEnPersona: true, atributos: ["grupo-pequeno"], providerId: "civitatis",
    ...(kind === "own" ? { city: `Ciudad ${cityId}`, durationDays: 7, summary: "resumen ".repeat(25) } : {}),
  };
}
const base = heap();
const countries = [];
for (let c = 0; c < COUNTRIES; c++) countries.push({ id: c, iso2: "AR", slug: `pais-${c}`, name: `País ${c}`, href: `/destinos/pais-${c}`, indexable: true, cities: [], names: { es: `País ${c}`, en: `Country ${c}` } });
const cities = [];
for (let i = 0; i < CITIES; i++) {
  const g = i < guideList.length ? guideList[i] : null;
  const node = { id: i, slug: `ciudad-${i}`, name: `Ciudad ${i}`, href: `/destinos/pais-${i % COUNTRIES}/ciudad-${i}`, guide: g ? JSON.stringify(g) : null, guideUpdatedAt: g ? "2026-12-01" : null,
    activeTours: 8, indexableTours: 8, indexed: true, freeTours: [], paidTours: [], ownTrips: [], transportTrips: [], names: { es: `Ciudad ${i}`, en: `City ${i}` } };
  cities.push(node); countries[i % COUNTRIES].cities.push(node);
}
for (let i = 0; i < TOURS; i++) { const c = cities[i % CITIES]; (i % 5 === 0 ? c.freeTours : c.paidTours).push(card(i, i % 5 === 0 ? "free" : "paid")); }
for (let i = 0; i < TRIPS; i++) cities[i % CITIES].ownTrips.push(card(100000 + i, "own"));
const built = heap() - base;
const json = JSON.stringify(countries);
const parsed = (() => { const b = heap(); const v = JSON.parse(json); const p = heap() - b; return { p, v }; })();
console.log(JSON.stringify({ tours: TOURS, trips: TRIPS, cities: CITIES, guides: guideList.length, arbolArmado: mb(built), jsonL2: mb(json.length), arbolParseadoDeL2: mb(parsed.p) }));
