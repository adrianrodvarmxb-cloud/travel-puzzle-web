# Plan: páginas por atracción (REQ-11579, G-MX3 firmado el 18-12-2026)

- **Dirección:** `/destinos/{pais}/{ciudad}/{atraccion}`, la prevista en `docs/taxonomia-referentes.md`. Usa la ruta de la ficha, sin ruta nueva: si un tour ya tiene ese slug, gana el tour.
- **Agrupación:** lista curada en `src/destinations/lib/atracciones.ts` (nombre, ciudad y ciudades cercanas). Un tour entra si su título nombra la atracción. Vale para todos los proveedores.
- **Regla de Adri:** con menos de 3 tours publicados la página no existe (404, sin enlace y fuera del sitemap).
- **Contenido:** título, H1, conteos reales, tours con costo primero y Pieza libre después, migas e ItemList. Sin datos inventados de la atracción.
- **Enlaces:** la ciudad (y las cercanas de donde salen sus tours) muestra «Atracciones»; la atracción enlaza a ciudad y país por las migas.
- **Lecturas de base:** ninguna nueva; sale del árbol de destinos que ya está en caché.
- **Archivos nuevos:** `src/destinations/lib/atracciones.ts` y su prueba, `src/components/destinations/AtraccionView.tsx`. Sin carpetas nuevas.
- **Prueba:** `npx vitest run src/destinations/lib/atracciones.test.ts`.
- **SOLID:** la lógica es pura en `lib/`; la vista solo pinta y reutiliza `DestinationsLayout` y `TourGrid`.
- **Regreso:** revertir el PR; no toca datos.

## Ampliación (REQ-11730, firmada por Adri el 22-12-2026: «Sí, las 306»)

- La lista pasa a su propio archivo, `src/destinations/lib/atracciones-lista.ts` (nuevo, misma carpeta), con 306 atracciones.
- Se buscaron las frases que se repiten en los títulos de las 9,485 fichas en español y se eligieron a mano las que nombran un lugar o tema visitable con 3 o más tours.
- No cuentan los traslados. No entran los lugares que ya tienen página de ciudad ni dos nombres con los mismos tours.
- La ciudad enlaza primero la atracción con más tours; en celular la fila se desliza de lado.
- Prueba: `npx vitest run src/destinations/lib/atracciones.test.ts`. Regreso: revertir el PR; no toca datos.
