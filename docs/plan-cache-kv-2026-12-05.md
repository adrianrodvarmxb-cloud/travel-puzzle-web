# Plan do-plan — caché global en KV (REQ-11002, REQ-11047) · FIRMADO por el PO el 5-12-2026

Origen: auditoría 4-12-2026, hallazgo H02 (Crítico). Decisión del PO (4-12-2026, decisión 10): «Plan ya, ejecutar tras ola 1». Frente #888.

## 1. Auditoría (qué pasa hoy)
- La caché de datos (`src/cache/edge.ts`, L2) y la de páginas (`src/perf/worker-cache.ts`) usan la **Cache API**, que es **por centro de datos** de Cloudflare.
- Un centro de datos sin copia arma todo desde D1. El índice del catálogo pesa unos 18 MB por idioma (`src/catalog/snapshot.ts`).
- Medido el 4-12 con 9 peticiones desde 3 centros de datos: `/` tardó 24.6 s, `/tours` 27.7 s y `/en` 17.4 s en frío.
- El calentado después de publicar solo llena el centro de datos de GitHub. Googlebot y los clientes de MEX/QRO pagan el arranque en frío.
- REQ-11076 (#896, 4-12) ya evita reconstruir el índice dentro de la respuesta en un isolate caliente, pero no ayuda en un centro de datos nuevo.
- El token de FREETOUR (REQ-11047) vive en la memoria de cada tick del cron: hasta unos 1,440 `/login` al día.

## 2. Qué se construye
1. **L2 en dos niveles para datos.** Primero la Cache API local, que es rápida y no cuesta. Si no hay copia, se busca en **KV global**, con llave versionada. Si KV la tiene, también llena la Cache API local.
   - Se escribe en los dos al armar.
   - Solo entran las familias pesadas: `catalog` (índice por idioma), `destinations` (árbol de destinos) y `home`.
   - Las demás siguen como hoy.
2. **Token de FREETOUR en KV** con TTL de 50 min (REQ-11047). Los ticks del cron lo reutilizan; meta: ≤ 30 `/login` al día.
3. **Calentado global.** El calentado de después de publicar llena KV, y KV sirve a todos los centros de datos.
4. **Páginas HTML:** se quedan en la Cache API (gate A). Con los datos en KV, un centro de datos en frío solo renderiza; ya no reconstruye desde D1.

## 3. Estructura de carpetas
Sin carpetas nuevas. Archivos nuevos:
```
src/cache/lib/tiered-l2.ts         (puro: Cache API + KV, inyectados)
src/cache/lib/tiered-l2.test.ts
src/freetour/lib/token-store.ts     (puro: token con vencimiento, almacén inyectado)
src/freetour/lib/token-store.test.ts
```
Cambian:
- `src/cache/edge.ts`: arma el L2 en dos niveles con el binding `CACHE_KV`.
- `src/freetour/api.ts`: recibe el almacén del token.
- `wrangler.jsonc`: binding `kv_namespaces` → `CACHE_KV`.
- El workflow de calentado.

## 4. Unit tests (primero en rojo)
- `tiered-l2.test.ts`:
  - REQ-11002: un fallo en local con acierto en KV devuelve el valor de KV y llena local.
  - Un fallo en los dos devuelve null.
  - `put` escribe en los dos niveles, con TTL mínimo de 60 s en KV.
  - Una familia no pesada no toca KV.
  - Un error de KV no tumba la petición y se registra.
- `token-store.test.ts`:
  - REQ-11047: el token vigente se reutiliza.
  - El token vencido o a menos de 5 min de vencer pide `/login`.
  - Si el almacén falla, el `/login` normal sigue funcionando.
- Comando: `npx vitest run src/cache/lib/tiered-l2.test.ts src/freetour/lib/token-store.test.ts`.
- Medición de aceptación: TTFB en frío < 3 s en `/`, `/tours` y `/en`, desde 3 centros de datos distintos (curl con `cf-ray`), después del calentado.

## 5. SOLID
- **SRP:** `tiered-l2` solo decide en qué nivel leer y escribir; `shared-cache` no cambia.
- **DIP:** los almacenes (Cache API, KV) y el reloj se inyectan, igual que hoy `L2Store`.
- **OCP:** una familia nueva para KV es una línea en la lista; no se toca la lógica.

## 6. Gates para firma (uno por uno)
- **A. Alcance**
  - A1 (recomendado): solo los datos pesados en KV; las páginas HTML siguen en la Cache API.
  - A2: también las páginas HTML en KV. Más escrituras: miles de URLs cada 5 min, con riesgo de pasar el millón de escrituras incluido.
- **B. Namespace KV**
  - B1 (recomendado): lo creo yo con el conector de Cloudflare (`travel-puzzle-cache`) y lo conecto en `wrangler.jsonc`.
  - B2: lo creas tú desde el panel.
- **C. Costo**
  - Con el plan Workers Paid entran 10 M de lecturas y 1 M de escrituras al mes. El estimado con A1 está muy por debajo.
  - C1 (recomendado): seguir sin tope.
  - C2: alerta si pasa del 50 % del incluido.
- **D. Token de FREETOUR (REQ-11047)**
  - D1 (recomendado): en el mismo KV.
  - D2: en D1 (tabla `SyncRun`, con migración).

## 7. Riesgos y regreso
- KV tarda hasta 60 s en propagarse entre centros de datos. Un centro de datos puede servir una copia de hace un minuto; el catálogo se sincroniza una vez al día, así que no afecta.
- Regreso: quitar el binding `CACHE_KV` en `wrangler.jsonc`. `tiered-l2` sin KV se comporta exactamente como hoy (test).

## Firmas del PO (5-12-2026, opción múltiple)
- A: «Solo datos pesados (Recomendado)».
- B: «Lo creo yo (Recomendado)» → namespace `travel-puzzle-cache` creado por el agente con el conector de Cloudflare (id `2870ace143cc40569d998c86dc25fa7d`).
- C: «Alerta al 50 %» → aviso por WhatsApp (Mila) si el uso de KV pasa de la mitad de lo incluido; va en un PR aparte (workflow diario).
- D: «En el mismo KV (Recomendado)».
