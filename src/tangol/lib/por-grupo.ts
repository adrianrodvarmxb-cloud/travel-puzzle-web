/**
 * REQ-12333 · Tours de Tangol cuya tarifa pública es por GRUPO, no por persona (tabla «per group (1-N passengers)» de
 * la página de cada tour en tangol.com, leída el 24-12-2026). Sin esto el sitio dice «por persona» y multiplica el
 * precio del grupo por cada viajero; mientras tanto no se cobran en línea. Puro.
 * shortcut: lista fija; la API no la distingue en lo que leemos. Quitar al cobrar por grupo con `PaxFrom`/`PaxTo`.
 */
const POR_GRUPO: ReadonlySet<number> = new Set([
  469, 878, 1644, 1705, 1829, 1851, 1864, 1865, 1866, 1878, 1882, 1885,
  1887, 1889, 1891, 1896, 1947, 1948, 2169, 2177, 2178, 2180, 2181, 2182,
  2191, 2192, 2197, 2198, 2211, 2212, 2316, 2317, 2320, 2378, 2381, 2385,
  3861, 3864, 5114, 5115, 5116, 5119, 5120, 5121, 5124, 5127, 5129, 6556,
  6557, 6561, 6562, 6576, 6582, 6646, 6668, 6851, 6852, 9974, 9975, 11013,
  11026, 12046, 12047, 12048, 12049, 12054, 12058, 12063, 12064, 12066, 12067, 14110,
  14112, 14113, 14114, 14115, 15112, 16117, 16118, 18133, 25223, 25224, 28316, 32343,
  33345, 36547, 36548, 36553, 36554, 36555, 36557, 37653, 44718, 47820, 47867, 47868,
  47869, 47870, 47926, 47981, 47997, 49140, 49142, 49143, 49199,
]);

// REQ-12333
export function esPrecioPorGrupo(externalId: number): boolean {
  return POR_GRUPO.has(externalId);
}
