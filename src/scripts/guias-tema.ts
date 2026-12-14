/**
 * REQ-1229 + REQ-1236: CLI del agente diario para las guías: las 5 ciudades que tocan hoy y los términos que no se pueden repetir.
 * Orden (REQ-10963, REQ-10965, REQ-11115): primero las ciudades con algún proveedor distinto de FREETOUR (`proveedores` no vacío),
 * luego el calendario del blog, las 37 con viaje propio y el resto por tours del catálogo /api/guias/ciudades. El validador
 * (guias-ciudad.ts) rechaza una guía de una ciudad solo FREETOUR mientras falten guías de ciudades con otros proveedores.
 * REQ-11447: salta las ciudades que ya están en la reserva (rama reserva/contenido).
 * Doc y prompt del agente: docs/guias/agente-guias.md.
 *   npx tsx src/scripts/guias-tema.ts
 */
import { guidesForToday, blogTerms, reserveCitiesFromGitHub } from "../destinations/guias-run";
import { loadGuides } from "../destinations/guias";
import { todayCdmx } from "../blog/diario-run";

(async () => {
  const site = (process.env.SITE_URL || "https://travelpuzzle.com.mx").replace(/\/+$/, "");
  // REQ-11447: las ciudades que ya están en la reserva (rama reserva/contenido) no se eligen para hoy.
  const reservadas = await reserveCitiesFromGitHub(process.env.GITHUB_REPOSITORY || "adrianrodvarmxb-cloud/travel-puzzle-web", (u) => fetch(u, { headers: { "user-agent": "travel-puzzle-guias-tema" } }));
  const r = await guidesForToday({ siteUrl: site, fetch: (u) => fetch(u), reservadas: reservadas ?? [] });
  console.log(JSON.stringify({
    hoy: todayCdmx(new Date()),
    regla: "Primero las ciudades con proveedores distintos de FREETOUR (proveedores no vacío); el validador rechaza las demás mientras falten (REQ-11115).",
    ciudadesDeHoy: r.ciudades.map((k) => ({ clave: k, pagina: `${site}/destinos/${k}`, proveedores: r.proveedores[k] ?? [] })),
    guiasPublicadas: r.publicadas,
    ciudadesEnReserva: reservadas ?? "no se pudo leer la reserva",
    terminosUsados: [...blogTerms().map((t) => t.term), ...loadGuides().map((g) => g.targetTerm)],
  }, null, 2));
})();
