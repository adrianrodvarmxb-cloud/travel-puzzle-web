# SEO de Valor Proyectos aplicado a Travel Puzzle

Fecha: 11 dic 2026. Petición del PO: «revisión de SEO aplicar todo lo que se hizo con Valor proyectos» e «igual en las guías».
Folios: REQ-11269 (petición), REQ-11270 a REQ-11276. Frente: issue #1122.
Fuente: repo `adrianrodvarmxb-cloud/valor-proyectos-landing` (solo lectura): `docs/seo/` (diagnóstico, ia, sitelinks-plan, mapa-clusters, términos), `docs/entregables/` (indexación, reportes), `robots.txt`, `llms.txt` y `tests/seo.test.js`.
Revisión complementaria con producción en vivo: `/mnt/project-files/seo-2026-12-11/brechas-vs-valor-proyectos.md` (hilo de seguridad, REQ-11280 a REQ-11283).

## Qué hizo Valor Proyectos y cómo queda en Travel Puzzle

| Práctica de Valor Proyectos | Travel Puzzle antes | Qué se hace aquí |
|---|---|---|
| Diagnóstico con línea base repetible (pruebas que fallan en rojo) | Muchas pruebas en `src/seo/lib/*.test.ts`, sin documento de línea base | Este documento + `indexacion.md` + `reportes-monitoreo.md` (REQ-11275) |
| robots.txt con buscadores de IA por nombre | Ya estaba (`src/seo/lib/robots.ts`) | Nada |
| llms.txt | Ya estaba, más `llms-full.txt` | Sección en inglés: PR #1148 (REQ-11282) |
| Una sola entidad de negocio con `@id` en todo el sitio | `#organization` en el layout, repetida en inicio, /nosotros y /contacto | Una por página: PR #1139 (REQ-11270) |
| Socios como `Person` con `@id`, `jobTitle`, `worksFor` y `founder` | No había `Person` | `Person` de Claudia y Adrián con lo que ya publica el blog; `founder` = Claudia: PR #1139 (REQ-11270). Decisión D4 abajo |
| Autor del artículo = la misma `Person` (`@id`) | `author` sin `@id` | PR #1139 (REQ-11270) |
| `WebSite` con `@id` en el inicio | Había `WebSite` + `SearchAction`, sin `@id` | `#website`: PR #1139 (REQ-11270) |
| Guías y artículos con autor, editor y fechas | Las guías de ciudad no tenían `Article` | `Article` de la guía en la página de ciudad: PR #1139 (REQ-11271) |
| Sitemap con todas las páginas, lastmod real y sin `<loc>` repetidos | Faltaban inicio y /tours; sin hreflang en páginas y blog | PR #1136 (REQ-11272); /traslados, /ayuda y legales en PR #1145 (REQ-11281) |
| Titles «Sección \| Marca» de 30 a 60 caracteres | Mezcla de «·» y «\|» | Formato único sin cambiar copy: PR #1149 (REQ-11273). Tope de 60 en blog y ciudades: decisión D3 |
| Migas visibles + `BreadcrumbList` de la misma fuente | Bien en destinos; /tours sin migas visibles; blog con dos fuentes | PR #1151 (REQ-11274, visible: OK visual del PO) |
| Open Graph propio por página | 8 páginas con el og del inicio | PR #1141 (REQ-11280) |
| FAQPage con las preguntas visibles; índice del blog como `Blog` | Solo en ciudades | PR del hilo de seguridad (REQ-11283) |
| Mapa pilar → clúster y «Artículos relacionados» | Clúster del blog (REQ-968) | Frente #1119 (topic cluster, PR #1125); no se duplica aquí |
| Checklist de publicación del blog | No había | `docs/blog/checklist-publicacion.md` del frente #1119 |
| Reglas de redacción para IA (respuesta primero, H2 en pregunta, fuente en el mismo párrafo) | Ya en `docs/blog/agente-diario.md` y en las guías | Reglas SEO de las guías (término, título, enlaces internos, sin canibalización): REQ-11276 en `docs/guias/agente-guias.md` |
| 404 propio, alt en imágenes, AVIF/WebP | Ya estaba | Nada |
| Indexación a mano en Search Console y reportes de 2 meses | No había registro | `indexacion.md` y `reportes-monitoreo.md` (tarea del PO) |

## Decisiones del PO (se preguntan una por una)

| # | Decisión | Recomendada |
|---|---|---|
| D1 | `www.travelpuzzle.com.mx` responde 200: redirigir con 301 al dominio sin www (Cloudflare, candado) | Sí, regla 301 en Cloudflare |
| D2 | Meta description propia de /tours y /destinos (hoy repiten o enlistan países) | Sí, con texto que el PO apruebe |
| D3 | Tope de 60 caracteres en el title de blog y ciudades (quitar la marca si no cabe) | Sí, la regla de las fichas (REQ-11141) |
| D4 | `Person` de Claudia y Adrián en los datos estructurados (PR #1139) o solo la empresa | `Person` con lo que ya se ve en el blog |
| D5 | `sameAs` de LinkedIn y Google Business Profile | Solo con URLs reales que pase el PO |
| D6 | Tipo `TravelAgency` en lugar de `Organization` | Sí, si el domicilio puede publicarse |
| D8 | Fotos de ficha servidas desde el dominio propio (R2) | Plan aparte |
| D9 | Search Console: verificar, reenviar sitemaps y pedir indexación (`indexacion.md`) | Sí, tarea del PO |
