// REQ-10993 (INC-032): medición de memoria del índice del catálogo (`loadCatalog`) con las proporciones reales de producción
// (agregados de D1 del 4-12-2026, sin contenido): 9,576 tours activos; 359,635 fechas de salida (37.5 por tour); texto de
// búsqueda title+brief+nombres ≈ 410 caracteres; 1,148 ciudades; 137 países.
// Uso: node --expose-gc src/scripts/medir-indice-catalogo.mjs '{}' | '{"joinDates":true}' | '{"shareNames":true}'
// Resultado del 4-12-2026: {} 28.1 MB parseado + 13.2 MB JSON; {"joinDates":true} 17.7 MB + 12.5 MB (lo que publica REQ-10993).
const N = 9576, DATES = 37.5, LANGS = ["es", "en", "pt", "de", "fr", "it"];
const heap = () => { global.gc(); return process.memoryUsage().heapUsed; };
const mb = (b) => (b / 1048576).toFixed(1) + " MB";
const pad = (n) => String(n).padStart(2, "0");
function datesFor(i) { const out = []; const n = Math.round(DATES + ((i % 7) - 3)); for (let k = 0; k < n; k++) { const d = new Date(Date.UTC(2026, 11, 4 + k + (i % 3))); out.push(`${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`); } return out; }
const names = (base, i) => LANGS.map((l) => `${base} ${i} ${l}`);
function build(mode) {
  const cityNamesById = new Map(), countryNamesById = new Map();
  const entries = [];
  for (let i = 0; i < N; i++) {
    const cityId = i % 1148, countryId = i % 137;
    const d = datesFor(i);
    let cityNames, countryNames;
    if (mode.shareNames) {
      cityNames = cityNamesById.get(cityId) ?? cityNamesById.set(cityId, names("ciudad", cityId)).get(cityId);
      countryNames = countryNamesById.get(countryId) ?? countryNamesById.set(countryId, names("pais", countryId)).get(countryId);
    } else { cityNames = names("ciudad", cityId); countryNames = names("pais", countryId); }
    entries.push({
      languages: ["es", "en"], dates: mode.joinDates ? d.join(",") : d,
      id: `cm${String(i).padStart(22, "0")}`, cityId, countryId, categoryId: 3, price: 25.5, rating: 4.7, reviews: 120,
      durationMinutes: 180, createdAt: 1764800000000 + i, updatedAt: 1764800000000 + i,
      text: `tour ${i} ` + "palabra ".repeat(50) + `ciudad ${cityId} pais ${countryId}`,
      cityNames, countryNames, formato: "Tour", temas: ["historia", "cultura"], atributos: ["grupo-pequeno"],
    });
  }
  return entries;
}
{ const mode = JSON.parse(process.argv[2] || "{}");
  const before = heap();
  const entries = build(mode);
  const after = heap();
  const json = JSON.stringify(entries);
  const afterJson = heap();
  const parsed = JSON.parse(json);
  const afterParse = heap();
  console.log(JSON.stringify(mode), "| entradas en memoria:", mb(after - before), "| JSON (L2):", mb(json.length), "| JSON + cadena:", mb(afterJson - after), "| copia parseada (isolate nuevo):", mb(afterParse - afterJson), "| total pico:", mb(afterParse - before));
  void parsed; void entries;
}
