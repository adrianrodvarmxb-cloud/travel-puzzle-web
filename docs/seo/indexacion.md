# Indexación a mano en Search Console · Travel Puzzle

La hace Claude en el navegador con la sesión del PO (REQ-11275, 22-12-2026). Copia de la guía de Valor Proyectos (`docs/entregables/indexacion.md`). Se hace **después** de publicar cada PR de SEO: Google tiene que encontrar la página ya publicada.

## Una sola vez
1. Search Console › Agregar propiedad › **Dominio** `travelpuzzle.com.mx` (verificación por registro TXT en Cloudflare; es DNS, lo hace el PO).
2. Antes de cambiar nada, exporta la **línea base**: Rendimiento › Consultas y Páginas, últimos 3 meses (CSV). Va fuera del repo.

## Después de cada publicación
1. **Sitemaps**: reenvía `https://travelpuzzle.com.mx/sitemap-index.xml`.
2. **Inspección de URL**: pega cada URL de la lista, «Probar URL publicada» y «Solicitar indexación». Google limita las solicitudes por día; si te frena, sigue al día siguiente en el mismo orden.
3. Anota la fecha en la columna «Pedida».

## Lista, en orden de prioridad

| # | URL | Por qué | Pedida |
|---|---|---|---|
| 1 | https://travelpuzzle.com.mx/ | Inicio | |
| 2 | https://travelpuzzle.com.mx/en | Inicio en inglés | |
| 3 | https://travelpuzzle.com.mx/destinos | Hub de destinos (sitelinks) | |
| 4 | https://travelpuzzle.com.mx/tours | Hub de experiencias (sitelinks) | |
| 5 | https://travelpuzzle.com.mx/la-primera-pieza | Colección gancho | |
| 6 | https://travelpuzzle.com.mx/guias | Índice de guías | |
| 7 | https://travelpuzzle.com.mx/blog | Índice del blog | |
| 8 | https://travelpuzzle.com.mx/nosotros | Entidad y autores (E-E-A-T) | |
| 9 | Las 10 ciudades con más experiencias con costo (`/destinos/{pais}/{ciudad}`) | Páginas con guía y catálogo | |

## No pedir
- Direcciones que redirigen (fichas viejas `/tours/{id}`, `www.` cuando exista la 301): Google sigue la redirección solo.
- Páginas con `noindex` (pago, reserva, cuenta, idiomas pt/fr/it/de).
