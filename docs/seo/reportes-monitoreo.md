# Monitoreo de 2 meses · Travel Puzzle

REQ-11275. Copia de la propuesta de Valor Proyectos (`docs/entregables/reportes-monitoreo.md`). No promete posiciones ni fechas en Google o en asistentes de IA: los sitelinks los decide Google, suelen tardar de 2 a 6 meses y necesitan búsquedas por la marca.

| Semana | Qué | Datos |
|---|---|---|
| 0 | Línea base (antes de publicar los PRs de SEO) | Search Console › Consultas y Páginas, 3 meses |
| 1 | Arranque | URLs pedidas (`indexacion.md`) y su estado en Inspección de URL |
| 2, 3, 5, 6, 7 | Semanal corto | Páginas indexadas/pendientes, errores nuevos (Páginas, Datos estructurados), una cosa que cambió |
| 4 y 8 | Corte y cierre | Clics, impresiones y posición por página y consulta contra la línea base; resultados enriquecidos (Prueba de resultados enriquecidos en inicio, una ciudad con guía, una ficha y un post) |

- Los CSV van fuera del repo (es público).
- Sin conclusiones con menos de 4 semanas de datos de una página nueva.
- La analítica de eventos (GA4 o PostHog) está pendiente en otro frente; sin ella el reporte solo trae Search Console.
- La revisión semanal de sitemaps (`src/scripts/sitemaps-revisar.ts`) sigue igual.
