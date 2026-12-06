# Ola 15 · Ficha única: peso antes y después (REQ-10861, 22-11-2026)

Regla firmada (REQ-10633, plan ficha única §ola 15): «la ficha nueva no pesa más que la actual».

## Cómo se midió
- Ficha: `/destinos/ar/el-calafate/minitrekking-glaciar-perito-moreno` (Tangol).
- **Antes** (plantilla de hoy): producción, `travelpuzzle.com.mx`, commit `7afa634` con `FICHA_UNICA_TANGOL_ENABLED: "preview"` (producción pinta la ficha de hoy).
- **Después** (plantilla única, `FichaView`): versión sin tráfico `pr-719-travel-puzzle-web.adrianrodvarmxb.workers.dev`, mismo código, donde la bandera en "preview" pinta la plantilla nueva.
- Lighthouse 12.2.1, Chromium headless, desde el contenedor de la constructora: móvil 3 corridas por lado, escritorio 2. Se compara la mediana con `compareWeight` (`src/perf/lib/budget.ts`).
- **Igual a igual:** el dominio de producción manda el CSS por Early Hints (Lighthouse lo cuenta en 0 bytes en 2 de 3 corridas) y suma el beacon de Cloudflare Web Analytics (`beacon.min.js`, `/cdn-cgi/rum`, ~10.5 KB) que `workers.dev` no tiene. La comparación igual a igual quita esas dos cosas de los dos lados; el CSS pesa lo mismo en ambos (31 KB transferidos, 189 KB sin comprimir).

## Resultado (KB transferidos, mediana)

| Dispositivo | Medición | Antes | Después | Diferencia | ¿No pesa más? |
|---|---|---|---|---|---|
| Móvil | crudo | 741.4 | 750.9 | +9.5 | — (no comparable: CSS por Early Hints y beacon) |
| Móvil | igual a igual | 730.1 | 719.8 | **−10.3** | Sí |
| Escritorio | crudo | 1,243.5 | 1,253.6 | +10.0 | — (misma razón) |
| Escritorio | igual a igual | 1,232.9 | 1,222.5 | **−10.4** | Sí |

Sin comprimir: móvil 1,631 → 1,600 KB (−31 KB), escritorio 2,130 → 2,100 KB (−30 KB). Por tipo (sin comprimir): JS 935 → 903 KB, HTML 95 → 109 KB, fuentes 94 → 81 KB (una woff2 menos), imágenes y CSS iguales. Peticiones: 49 → 46.

## Otras métricas (solo referencia; el contenedor es más lento que el Moto G Power de la base del 12-11, no se comparan con esa base)
- Móvil, mediana: TBT 1,384 → 593 ms; LCP 5.04 → 4.26 s; CLS 0.000 en los dos. TTFB del preview ~660 ms (workers.dev sin la caché del borde) contra ~30 ms en producción: el LCP del «después» va castigado por el servidor.
- Escritorio, mediana: TBT 157 → 84 ms; LCP 1.80 → 1.24 s.
- 0 imágenes fuera de pantalla en las 10 corridas (REQ-1564).
- REQ-1560 (LCP < 2.5 s móvil) y REQ-1562 (TBT < 200 ms móvil) siguen NO CUMPLIDO con las dos plantillas. REQ-1563 (< 1.5 MB) cumple en móvil (0.73 MB) y en escritorio para esta ficha (1.22 MB).

## Siguiente
- Al encender `FICHA_UNICA_TANGOL_ENABLED: "true"` (ranura Fable), repetir la medición en el mismo dominio de producción: así la comparación cruda ya es igual a igual.
- REQ-1560/1562: el JS (`1255-*.js` y el documento) es el principal costo de arranque; se ataca en la ola 15 con PRs propios, midiendo antes y después.

## 23-11-2026 · REQ-10865: zod y el diccionario fuera del navegador (#734)
- Qué cambió: la barra, el reporte de errores, la tarjeta del mapa y la etiqueta «Favorito» dejaron de arrastrar zod (~96 KB sin comprimir) y el diccionario de la taxonomía con sus mapeos validados al cargar.
- Primera carga (informe de `next build`, gzip): `/` 200 → 172 KB, `/tours` 255 → 205, `/destinos/[pais]/[ciudad]` 196 → 168, ficha 270 → 219, `/viajes/…` 235 → 183, `/tours/[id]` 231 → 203.
- Lighthouse 12.2.1 móvil contra producción (`www.travelpuzzle.com.mx`), mismo contenedor, 3 corridas por lado, antes (8:54 CDMX, `ef43df7`) y después (10:55 CDMX, `d73e4a0`):

| Página | TBT antes → después (mediana) | JS transferido | LCP (mediana) |
|---|---|---|---|
| Ficha `/destinos/ar/el-calafate/minitrekking-glaciar-perito-moreno` | 1,137 → 783 ms | 305 → 250 KB | 5.68 → 5.41 s |
| `/tours` | 680 → 401 ms | 297 → 244 KB | 6.95 → 6.00 s |

- REQ-1562 (TBT < 200 ms móvil) y REQ-1560 (LCP < 2.5 s) siguen NO CUMPLIDO; REQ-1563 baja de peso en las dos páginas.
- Siguiente: revisar qué scripts carga el arranque de la ficha y de `/tours` (Lighthouse `bootup-time` y `unused-javascript`) y atacarlos uno por PR.

## 24-11-2026 · REQ-10871: el barril del inicio fuera de las demás páginas
- Qué cambió: 17 páginas y vistas que solo usan el pie (`SiteFooter`), la burbuja (`WhatsAppBubble`) o `ExpertCta` los importaban desde el barril `@/components/home/v2`, que reexporta los 12 componentes de cliente del inicio; Next metía los 12 en el JS de cada una de esas páginas. Ahora cada una importa desde el archivo del componente. Sin cambio visible.
- Primera carga (informe de `next build`, gzip): ficha `/destinos/[pais]/[ciudad]/[slug]` 207 → 199 KB, `/tours` 194 → 187, `/viajes/[destino]/[slug]` 173 → 161, `/destinos` 160 → 148, `/destinos/[pais]/[ciudad]` 156 → 149, `/blog` 155 → 143, legales 155 → 143. El inicio `/` no cambia (160 KB).
- Línea base del día (Lighthouse 12.2.1 móvil, preview `pr-741` = main, ficha de El Calafate con la plantilla única, 3 corridas): TBT 297 / 524 / 111 ms (mediana 297), LCP mediana 4.83 s, 685 KB. El TBT varía mucho entre corridas desde el contenedor; la medición en producción va después del merge.
- `/tours` en escritorio (REQ-1563, < 1.5 MB): hoy 2.51 MB; 1.35 MB son las teselas y tipografías del mapa (openfreemap) y 289 KB su librería, que arrancan porque el mapa está en la primera pantalla. Bajarlo cambia lo que ve el visitante (decisión del PO, sin construir).
- Producción después del deploy 45423673238 (`4e3c7b9`), Lighthouse 12.2.1 móvil, mediana de 3: ficha de El Calafate JS 229 KB, TBT 696 ms (corridas 696/866/661), LCP 4.54 s; `/tours` JS 233 KB, TBT 462 ms (401/465/462), LCP 6.39 s. Baja el peso; el TBT no cambia de forma medible desde el contenedor. REQ-10871 CUMPLIDO; REQ-1562 sigue NO CUMPLIDO.

## 26-11-2026 · REQ-10884: el contexto del idioma sin repintados (#763)
- Qué cambió: el valor de `useLanguage()` conserva su identidad (`useMemo`/`useCallback`) y «ya detectado» va en `useLanguageReady()`; los ~62 consumidores ya no se repintan ~100 ms después de hidratar ni cuando se repinta `AppProviders`. Sin cambio visible.
- Lighthouse 12.2.1 móvil desde el contenedor, 5 corridas por lado, `pr-762` (= main) → `pr-763`:

| Página | TBT mediana | Corridas TBT | Arranque JS (mediana) |
|---|---|---|---|
| Ficha de El Calafate | 373 → 430 ms | 265–729 → 265–543 | 856 → 1,033 ms |
| `/tours` | 517 → 495 ms | 381–817 → 378–659 | 1,884 → 1,666 ms |

- La diferencia queda dentro del ruido. REQ-1562 sigue NO CUMPLIDO. Lo siguiente con más peso: el `QueryClient` que se vuelve a crear cuando el idioma está listo (`QueryProvider`, `isReady`) y la pantalla de carga de pantalla completa (decisión del PO).

## 1-12-2026 · Medición en producción y qué pesa en el arranque (REQ-1560/1562, abre REQ-10979)
- Lighthouse 12.2.1 móvil contra `www.travelpuzzle.com.mx` (main `0a2ca8a`), 3 corridas, desde el contenedor de la constructora (Opus, 23:40 UTC).

| Página | TBT (corridas) | LCP (corridas) | Peso | Arranque JS (mediana) |
|---|---|---|---|---|
| `/tours` | 560 / 381 / 564 ms | 3.85 / 4.59 / 5.43 s | 972 KB | 1,484 ms |
| Ficha de El Calafate | 511 / 443 / 356 ms | 5.65 / 5.24 / 5.00 s | 665 KB | 975 ms |

- Quién se lleva el arranque: el chunk `1255-*.js` (runtime del App Router de Next, 171 KB sin comprimir; 892 ms de script en `/tours`, 506 en la ficha) y el propio documento (913 ms en `/tours`, sin script: análisis del HTML y del payload RSC). En la ficha también `main-app` (221 ms). El chunk 1255 es de Next: baja solo si hay menos que hidratar.
- **Hallazgo (REQ-10979):** el HTML de `/tours` pesa 626 KB sin comprimir (63 KB transferidos); 450 KB son el payload RSC y de ellos **355 KB son `ownTrips`**, los 246 viajes propios con todos sus campos (`summary`, `cities`, `price`, `path`, `dates` 120 KB, `createdAt`, `agencyId`, `dayTrip`…). `initialToursData` (la página de 50 tours) solo pesa 28 KB porque ya pasa por `slimToursPage`. Recortar `ownTrips` a los campos que usa el navegador es el siguiente PR de la ola 15, con medición antes y después.
- REQ-1560, REQ-1562 siguen NO CUMPLIDO; REQ-1563 cumple en móvil en las dos páginas.

## 5-12-2026 · `/tours` después de `ownTrips` compacto (REQ-10979, cierre)
- Producción `www.travelpuzzle.com.mx` con main `a29a0ac9`, desde el contenedor de la constructora (Opus, 23:38 CDMX).
- Payload RSC de `/tours` (petición con `RSC: 1`): 238,217 bytes sin comprimir, 3 descargas iguales (~41.8 KB transferidos). Meta < 250 KB: cumple. Antes (1-12): 450 KB dentro del HTML, 355 KB de ellos `ownTrips`.
- HTML de `/tours`: 444,897 bytes sin comprimir (antes 626 KB); ~55 KB transferidos (antes 63 KB).
- Lighthouse 12.2.1 móvil, 5 corridas:

| Medida | Antes (1-12, 3 corridas) | Después (5-12, 5 corridas) |
|---|---|---|
| TBT | 560 / 381 / 564 ms (mediana 560) | 580 / 407 / 499 / 522 / 418 ms (mediana 499) |
| LCP | mediana 4.59 s | 4.95 / 4.79 / 4.97 / 4.77 / 4.87 s (mediana 4.87) |
| Arranque JS (mediana) | 1,484 ms | 1,289 ms |
| Peso transferido | 972 KB | 969 KB |

- La medición «antes» tuvo 3 corridas, no 5, y no se puede repetir porque producción ya cambió. El LCP no mejora de forma medible desde el contenedor (varía entre corridas); el arranque JS y el TBT bajan. REQ-1560 y REQ-1562 siguen como estaban: el peso grande de `/tours` es el mapa (REQ-1563, decisión del PO).

## 6-12-2026 · Qué elemento marca el LCP (REQ-11138, REQ-11139)
- Producción `de47b095`, Playwright con Chromium del contenedor, Moto G4, red 150 ms / 1.6 Mbps, CPU ×4, `PerformanceObserver` de `largest-contentful-paint`, 5 corridas (constructora Opus, ~11:30 UTC). Lighthouse 12.2.1 ya no da el elemento con este Chromium (falla `RootCauses`), por eso el observador.

| Página | Elemento LCP (5/5 corridas) | LCP (corridas) | Mediana | FCP mediana |
|---|---|---|---|---|
| `/tours` | texto del aviso de cookies (21,783 px²) | 4.12 / 3.82 / 4.04 / 4.06 / 3.86 s | 4.04 s | 1.24 s |
| Ficha Tangol El Calafate | foto de galería desde `www.tangol.com` (JPG 126 KB, sin transformar) | 3.93 / 2.95 / 3.00 / 2.97 / 2.97 s | 2.97 s | 1.18 s |
| `/` | foto del hero por `/cdn-cgi/image` (width 1200) | 2.81 / 2.71 / 2.86 / 2.92 / 2.61 s | 2.81 s | 1.22 s |

- `/tours`: el H1 se pinta con el FCP; el aviso (pintado tras `whenIdle`, 168 × 136 px en celular) es más grande y llega ~2.8 s después. Decisión del PO en REQ-11138.
- Ficha de Tangol: Transformations responde 403 para `www.tangol.com` (no es origen permitido). Tarea del PO en REQ-11139.
- Este método no es Lighthouse: los números no se comparan con las tablas de arriba, solo entre páginas del mismo día. REQ-1560 sigue NO CUMPLIDO.

