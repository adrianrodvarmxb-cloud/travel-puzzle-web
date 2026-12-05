# Inventario completo de lo que no está cerrado (REQ-10742)

Generado por `npx tsx src/scripts/dependencias-detenidas.ts` desde `docs/requisitos.md`, `wrangler.jsonc` y los workflows. No se edita a mano. El motivo sale de las palabras del estado de cada fila; «Sin clasificar» se revisa a mano.

Filas de requisitos: 1588 · sin cerrar: 591

## Resumen por motivo

| Qué lo detiene | Filas |
|---|---|
| Decisión, firma u OK del PO | 217 |
| Depende de otro folio sin cerrar | 100 |
| Pieza sin construir o en borrador | 60 |
| Sin iniciar (el estado no dice qué falta) | 53 |
| Falta publicar (PR, humo o merge) | 49 |
| Tercero (proveedor u otra empresa) | 20 |
| Tarea a mano del PO | 20 |
| Ola posterior del plan | 18 |
| Secreto o variable por cargar | 16 |
| Abogado | 15 |
| Carga de datos o migración | 14 |
| A medias (el estado no dice qué falta) | 7 |
| Sin clasificar (revisar a mano) | 2 |

## Banderas apagadas y variables vacías

| Bandera o variable | Estado | Dónde | Folio que la nombra | Estado del folio |
|---|---|---|---|---|
| `BIGBUS_OCTO_ENABLED` | apagada | wrangler.jsonc | REQ-10953 | CUMPLIDO (registrada; no es código) |
| `PROVIDER_CALENDAR_ENABLED` | apagada | wrangler.jsonc | REQ-10960 | CUMPLIDO en código (29-11-2026, constructora Fable: `src/tangol/lib/rates-request.test.ts` 2, `src/tours/availability-deps.test.ts` 3 (2 rojo → verde + 1 de car |
| `FICHA_UNICA_FREETOUR_ENABLED` | apagada | wrangler.jsonc | REQ-10974 | CUMPLIDO en código (1-12-2026, constructora Fable: `src/ficha/adapters/freetour.ts` con `whiteLabelText`/`whiteLabelList` y `dificultadDesdeTexto`; `npx vitest  |
| `FICHA_ADDONS_ENABLED` | apagada | wrangler.jsonc | REQ-10944 | EN CURSO (2-12-2026, constructora Fable): migración `migrations/0036_tour_option.sql` en main (#785) con `src/tangol/migration-0036.test.ts` 4/4 (columnas y tip |
| `CART_ADD_ENABLED` | apagada | wrangler.jsonc | REQ-10951 | PENDIENTE (camino autorizado el 26-11-2026; falta la preview con la bandera encendida y las capturas) |
| `SEARCH_LOG_ENABLED` | apagada | wrangler.jsonc | REQ-1311 | BLOQUEADO |
| `STRIPE_HOLD_ENABLED` | apagada | wrangler.jsonc | REQ-10565 | BLOQUEADO (es el «PR 4a» de la ola 8: `MakeBooking` tras el aviso «held» del webhook de REQ-3482, con `GetBookingDetails` ante respuesta dudosa y captura o libe |
| `PRUEBA_COBRO_ON` | apagada | wrangler.jsonc | REQ-11081 | EN CURSO (tests `src/payments/lib/prueba-cobro.test.ts` 5, `src/payments/prueba-cobro.test.ts` 7, `src/payments/prueba-cobro-route.test.ts` 5, `src/payments/str |
| `FREETOUR_POSTTOUR_PROMO_ENABLED` | apagada | wrangler.jsonc | REQ-11064 | PENDIENTE (borrador presentado al PO el 4-12-2026) |
| `FREETOUR_CHATBOT_ENABLED` | apagada | wrangler.jsonc | REQ-11064 | PENDIENTE (borrador presentado al PO el 4-12-2026) |
| `TAXONOMY_SYNC_ENABLED` | apagada | wrangler.jsonc | REQ-3510 | CUMPLIDO (fusionado en main con el PR #500, 4f18867a, 13 nov 2026; `TAXONOMY_SYNC_ENABLED`="false" en `wrangler.jsonc`. Suite completa `npx vitest run -t "REQ-" |
| `TAXONOMY_LINEAGE_ENABLED` | apagada | wrangler.jsonc | REQ-1305 | PENDIENTE |
| `TAXONOMY_CIRCUIT_EXTRA_ENABLED` | apagada | wrangler.jsonc | REQ-1303 | CUMPLIDO para `TAXONOMY_CIRCUITS_ENABLED` (#355, deploy 43123240415 con humo de producción verde, 12-11; en producción /destinos/pe/cusco/city-tour-cusco-qorica |
| `MARKETING_CONSENT_ENABLED` | apagada | wrangler.jsonc | REQ-1313 | BLOQUEADO (las dos que quedan en "false" en main; esperan la revisión del abogado, REQ-1323) |
| `BLOG_SHOW_DRAFTS` | apagada | wrangler.jsonc | REQ-256 | CUMPLIDO (apagado; src/blog/lib/registry.test.ts) |
| `SOCIAL_LINKEDIN_ENABLED` | apagada | wrangler.jsonc | REQ-1310 | EN CURSO (Facebook encendida: #293, deploy 42561967397 verde, 8-11; Instagram encendida: #301, deploy 42577832647 verde, 9-11; falta `SOCIAL_LINKEDIN_ENABLED`,  |
| `CART_PAYMENTS_ENABLED` | apagada | wrangler.jsonc | REQ-10986 | EN CURSO (2-12-2026: BLOQUEADO, el código lee un solo `STRIPE_SECRET_KEY`; 5-12-2026, firma 2 del PO «Construir prueba automática» (`claude/firmas-po-2026-12-05 |
| `VISA_ENABLED` | apagada | wrangler.jsonc | REQ-10907 | PENDIENTE · Qué falta (inventario frente 5, 27-11-2026, 7.º lote; 0 pruebas con el folio en el nombre salvo donde se dice): falta construir: `visaInfo` solo lo  |
| `ETIAS_ENABLED` | apagada | wrangler.jsonc | REQ-1315 | BLOQUEADO (a propósito) · Qué falta (inventario frente 5, 27-11-2026, 7.º lote; 0 pruebas con el folio en el nombre salvo donde se dice): nada que construir: la |

## Decisión, firma u OK del PO (217)

| Folio | Tipo | Depende de | Estado |
|---|---|---|---|
| REQ-027 | (tabla vieja) | — | CUMPLIDO (17-11-2026): 5 pruebas verdes (`drive.test.ts`), `AFFILIATES_ENABLED="true"` y en producción el script carga en /traslados (auditoría 7-11-2026, DOC-16). Pendiente aparte: /trenes da 404 (DOC-12, decisión del P |
| REQ-039 | (tabla vieja) | — | EN CURSO (falta OK del PO para escribir) |
| REQ-078 | (tabla vieja) | — | EN CURSO (log por corrida y horas desde el último sync: test verde; falta canal de aviso y registro de reservas de prueba) · Qué falta (inventario frente 5, 22-11-2026, 4.º lote): la alerta de 26 h solo queda en los logs |
| REQ-080 | (tabla vieja) | — | EN CURSO (revisión 17-11-2026): herramienta y checklist listas (6 pruebas verdes, `release-email-check.test.ts`); falta la primera corrida con reserva de prueba en producción (candado: OK del PO; registro vacío en `docs/ |
| REQ-107 | (tabla vieja) | — | EN CURSO (lógica con test verde; falta probar POST /payment en stage de FREETOUR y el OK del PO: candado Stripe) |
| REQ-130 | (tabla vieja) | — | EN CURSO (test verde; falta correr el workflow con OK del PO) |
| REQ-172 | (tabla vieja) | — | EN CURSO (tests verdes; falta OK del PO para publicar) |
| REQ-307 | (tabla vieja) | — | EN CURSO (regla de operación; falta que el workflow lo haga solo, con OK del PO) |
| REQ-119 | (tabla vieja) | — | EN CURSO (migración sin aplicar: candado) |
| REQ-353 | (tabla vieja) | — | CUMPLIDO en código (revisión 17-11-2026: 1 prueba verde, `alias-ingest.test.ts`; cobertura local del 6-11 solo GeoNames); falta la corrida del workflow «Alias de destino (ensayo)» con Wikidata: 0 corridas en GitHub Actio |
| REQ-370 | (tabla vieja) | — | CUMPLIDO (plan; implementación pendiente de decisión del PO) |
| REQ-470 | (tabla vieja) | — | EN CURSO (falta correr el workflow con OK del PO) |
| REQ-473 | (tabla vieja) | — | EN CURSO (revisión 17-11-2026, constructora): el paso `escribir_pais` está en el workflow y en `src/scripts/geo-escribir.ts preparar-pais`, con pruebas verdes (`src/geo/lib/escritura.test.ts` 26/26 incluye las de REQ-473 |
| REQ-409 | (tabla vieja) | — | PENDIENTE (migración 0017: candado) |
| REQ-425 | (tabla vieja) | — | PENDIENTE (candado) |
| REQ-432 | (tabla vieja) | — | PENDIENTE (metas: gate G-T3) · Qué falta (inventario frente 5, 22-11-2026, 4.º lote): G-T3 sigue como «metas propuestas» (sin firma de los números) en `docs/gates-taxonomia-2026-11.md`; STATUS.md ya tiene la tabla con lo |
| REQ-450 | (tabla vieja) | — | EN CURSO (tests verdes; falta preview con la bandera y OK del PO) — **REEMPLAZADO en parte por REQ-850** (solo Favoritos, todos, por páginas) y **por REQ-10515/10516** (la parte «solo con reseñas reales»: lo sin reseñas  |
| REQ-453 | (tabla vieja) | — | EN CURSO (tests verdes; falta preview con la bandera y OK del PO) — **REEMPLAZADO en parte por REQ-852** (todas las excursiones, por páginas; el tope de 9 ya no aplica) y **por REQ-10515/10516** (gate C6: lo sin reseñas, |
| REQ-174 | (tabla vieja) | — | CUMPLIDO (falta OK del PO para publicar) · Qué falta (inventario frente 5, 1-12-2026, 9.º lote; pruebas con el folio en el nombre corridas hoy y producción revisada por curl a las 23:30 UTC): nada técnico: 12 pruebas ver |
| REQ-582 | (tabla vieja) | — | CUMPLIDO (falta OK del PO para publicar) · Qué falta (inventario frente 5, 1-12-2026, 9.º lote; pruebas con el folio en el nombre corridas hoy y producción revisada por curl a las 23:30 UTC): nada técnico: 8 pruebas verd |
| REQ-583 | (tabla vieja) | — | CUMPLIDO (falta OK del PO para publicar) · Qué falta (inventario frente 5, 1-12-2026, 9.º lote; pruebas con el folio en el nombre corridas hoy y producción revisada por curl a las 23:30 UTC): nada técnico: 1 prueba verde |
| REQ-584 | (tabla vieja) | — | CUMPLIDO (falta OK del PO para publicar) · Qué falta (inventario frente 5, 1-12-2026, 9.º lote; pruebas con el folio en el nombre corridas hoy y producción revisada por curl a las 23:30 UTC): nada técnico: 3 pruebas verd |
| REQ-585 | (tabla vieja) | — | CUMPLIDO (falta OK del PO para publicar) · Qué falta (inventario frente 5, 1-12-2026, 9.º lote; pruebas con el folio en el nombre corridas hoy y producción revisada por curl a las 23:30 UTC): nada técnico: 8 pruebas verd |
| REQ-520 | (tabla vieja) | — | CUMPLIDO (falta OK del PO para publicar) · Qué falta (inventario frente 5, 1-12-2026, 9.º lote; pruebas con el folio en el nombre corridas hoy y producción revisada por curl a las 23:30 UTC): nada técnico: 9 pruebas verd |
| REQ-521 | (tabla vieja) | — | CUMPLIDO (falta OK del PO para publicar) — **REEMPLAZADO en parte por REQ-860** (la posición: ya no va sobre la foto) · Qué falta (inventario frente 5, 1-12-2026, 9.º lote; pruebas con el folio en el nombre corridas hoy  |
| REQ-522 | (tabla vieja) | — | CUMPLIDO (falta OK del PO para publicar) · Qué falta (inventario frente 5, 1-12-2026, 9.º lote; pruebas con el folio en el nombre corridas hoy y producción revisada por curl a las 23:30 UTC): nada técnico: 8 pruebas verd |
| REQ-523 | (tabla vieja) | — | CUMPLIDO (falta OK del PO para publicar) · Qué falta (inventario frente 5, 1-12-2026, 9.º lote; pruebas con el folio en el nombre corridas hoy y producción revisada por curl a las 23:30 UTC): nada técnico: 4 pruebas verd |
| REQ-524 | (tabla vieja) | — | CUMPLIDO (falta OK del PO para publicar) · Qué falta (inventario frente 5, 1-12-2026, 9.º lote; pruebas con el folio en el nombre corridas hoy y producción revisada por curl a las 23:30 UTC): nada técnico: 6 pruebas verd |
| REQ-525 | (tabla vieja) | — | CUMPLIDO (falta OK del PO para publicar) · Qué falta (inventario frente 5, 1-12-2026, 9.º lote; pruebas con el folio en el nombre corridas hoy y producción revisada por curl a las 23:30 UTC): nada técnico: 3 pruebas verd |
| REQ-526 | (tabla vieja) | — | CUMPLIDO (falta OK del PO para publicar) — **REEMPLAZADO en parte por REQ-860** («★ Favorito» sale de la foto; la categoría se queda) · Qué falta (inventario frente 5, 1-12-2026, 9.º lote; pruebas con el folio en el nomb |
| REQ-531 | (tabla vieja) | — | CUMPLIDO (falta OK del PO para publicar) — **parte EN «Free tour» REEMPLAZADA por REQ-1103** (PO, 7 nov 2026, 06:06: en inglés la categoría es «Free Puzzle») — **fila «Tour → Visita guiada» REEMPLAZADA por REQ-1250** (de |
| REQ-527 | (tabla vieja) | — | CUMPLIDO en código (revisión 17-11-2026): 2 pruebas verdes (`ExperienceCard.test.ts`), carruseles en producción (auditoría 7-11-2026, D02/D03); falta la firma visual del PO del look and feel (sin registro en el repo) |
| REQ-530 | (tabla vieja) | — | CUMPLIDO (falta OK del PO para publicar) |
| REQ-532 | (tabla vieja) | — | CUMPLIDO (falta OK del PO para publicar) |
| REQ-533 | (tabla vieja) | — | CUMPLIDO (falta OK del PO para publicar) |
| REQ-534 | (tabla vieja) | — | CUMPLIDO (falta OK del PO para publicar) — **REEMPLAZADO en parte por REQ-865** (una base «excursión» de 6 h o más necesita señal de salida) |
| REQ-535 | (tabla vieja) | — | CUMPLIDO (falta OK del PO para publicar) |
| REQ-536 | (tabla vieja) | — | CUMPLIDO (falta OK del PO para publicar) |
| REQ-537 | (tabla vieja) | — | CUMPLIDO (falta OK del PO para publicar) |
| REQ-538 | (tabla vieja) | — | CUMPLIDO en el repo (falta aplicar en D1 con OK del PO) |
| REQ-570 | (tabla vieja) | — | CUMPLIDO (falta OK del PO para publicar) |
| REQ-571 | (tabla vieja) | — | CUMPLIDO (falta OK del PO para publicar) |
| REQ-572 | (tabla vieja) | — | CUMPLIDO (falta OK del PO para publicar) |
| REQ-573 | (tabla vieja) | — | CUMPLIDO (falta OK del PO para publicar) |
| REQ-574 | (tabla vieja) | — | CUMPLIDO (falta OK del PO para publicar) |
| REQ-575 | (tabla vieja) | — | CUMPLIDO (falta OK del PO para publicar) |
| REQ-576 | (tabla vieja) | — | CUMPLIDO (falta OK del PO para publicar) |
| REQ-577 | (tabla vieja) | — | CUMPLIDO (falta OK del PO para publicar) |
| REQ-578 | (tabla vieja) | — | CUMPLIDO (falta OK del PO para publicar) |
| REQ-579 | (tabla vieja) | — | CUMPLIDO (falta OK del PO para publicar) |
| REQ-580 | (tabla vieja) | — | CUMPLIDO (falta OK del PO para publicar) |
| REQ-581 | (tabla vieja) | — | CUMPLIDO (falta OK del PO para publicar) |
| REQ-588 | (tabla vieja) | — | CUMPLIDO (falta OK del PO para publicar) |
| REQ-540 | (tabla vieja) | — | CUMPLIDO (falta OK del PO para publicar) |
| REQ-541 | (tabla vieja) | — | CUMPLIDO (falta OK del PO para publicar) — **Ampliado por REQ-867…869** (títulos con dos actividades) |
| REQ-542 | (tabla vieja) | — | CUMPLIDO (falta OK del PO para publicar) |
| REQ-545 | (tabla vieja) | — | CUMPLIDO (falta OK del PO para publicar) |
| REQ-600 | (tabla vieja) | — | CUMPLIDO (falta OK del PO para publicar) |
| REQ-601 | (tabla vieja) | — | CUMPLIDO (falta OK del PO para publicar) |
| REQ-610 | (tabla vieja) | — | CUMPLIDO (#217 publicado; deploy 42342111245 con humo en producción en verde; falta el cobro real de $10 MXN del PO) · Qué falta (inventario frente 5, 1-12-2026, 8.º lote): tarea del PO: el cobro real de $10 MXN (candado |
| REQ-614 | (tabla vieja) | — | BLOQUEADO (migraciones 0020/0021 solo propuestas; candado) |
| REQ-625 | (tabla vieja) | — | EN CURSO (falta la reserva de prueba del PO) · Qué falta (inventario frente 5, 22-11-2026, 5.º lote): `ARMA_TU_VIAJE_ENABLED` ya está en "true" (`wrangler.jsonc:239`); ninguna prueba con el folio; falta solo la reserva d |
| REQ-546 | (tabla vieja) | — | CUMPLIDO (falta encender TAXONOMY_FILTERS_ENABLED con OK del PO) |
| REQ-982 | (tabla vieja) | — | EN CURSO (PR de encendido con humo; falta el OK del PO para fusionar) |
| REQ-850 | (tabla vieja) | — | CUMPLIDO (falta OK del PO) — **REEMPLAZADO en parte por REQ-10515** («y solo ellos»: después de los Favoritos entra el resto por puntaje del prior) |
| REQ-851 | (tabla vieja) | — | CUMPLIDO (falta OK del PO) |
| REQ-852 | (tabla vieja) | — | CUMPLIDO (falta OK del PO) |
| REQ-854 | (tabla vieja) | — | CUMPLIDO (falta OK del PO) |
| REQ-855 | (tabla vieja) | — | CUMPLIDO (falta OK del PO) |
| REQ-860 | (tabla vieja) | — | CUMPLIDO (falta OK del PO) |
| REQ-865 | (tabla vieja) | — | CUMPLIDO (falta OK del PO) — **CORREGIDO por REQ-1253** (INC-008: sin señal de salida no basta; hace falta señal de quedarse en la ciudad) |
| REQ-866 | (tabla vieja) | — | CUMPLIDO (falta OK del PO) |
| REQ-867 | (tabla vieja) | — | CUMPLIDO (falta OK del PO) |
| REQ-868 | (tabla vieja) | — | CUMPLIDO (falta OK del PO) |
| REQ-869 | (tabla vieja) | — | CUMPLIDO (falta OK del PO) |
| REQ-650 | (tabla vieja) | — | CUMPLIDO (tests; tras LOCALE_URLS_ENABLED="false", falta preview encendido y OK del PO) |
| REQ-651 | (tabla vieja) | — | CUMPLIDO (tests; tras LOCALE_URLS_ENABLED="false", falta preview encendido y OK del PO) |
| REQ-652 | (tabla vieja) | — | CUMPLIDO (tests; tras LOCALE_URLS_ENABLED="false", falta preview encendido y OK del PO) |
| REQ-653 | (tabla vieja) | — | CUMPLIDO (tests; tras LOCALE_URLS_ENABLED="false", falta preview encendido y OK del PO) |
| REQ-654 | (tabla vieja) | — | CUMPLIDO (tests; tras LOCALE_URLS_ENABLED="false", falta preview encendido y OK del PO) |
| REQ-655 | (tabla vieja) | — | CUMPLIDO (tests; tras LOCALE_URLS_ENABLED="false", falta preview encendido y OK del PO) |
| REQ-656 | (tabla vieja) | — | CUMPLIDO (tests; tras LOCALE_URLS_ENABLED="false", falta preview encendido y OK del PO) |
| REQ-657 | (tabla vieja) | — | CUMPLIDO (tests; tras LOCALE_URLS_ENABLED="false", falta preview encendido y OK del PO) |
| REQ-658 | (tabla vieja) | — | CUMPLIDO (tests; tras LOCALE_URLS_ENABLED="false", falta preview encendido y OK del PO) |
| REQ-659 | (tabla vieja) | — | CUMPLIDO (tests; tras LOCALE_URLS_ENABLED="false", falta preview encendido y OK del PO) |
| REQ-775 | (tabla vieja) | — | EN CURSO (src/ingest/backfill.test.ts; falta la corrida) · Qué falta (inventario frente 5, 22-11-2026, 5.º lote): `src/ingest/backfill.test.ts` 5 verdes hoy; el workflow «Respaldo de la copia exacta (retroactivo)» (`resp |
| REQ-752 | (tabla vieja) | — | CUMPLIDO (falta firma del PO de los mapeos; src/taxonomy/data/mapping/agencias.test.ts) |
| REQ-1102 | (tabla vieja) | — | **REEMPLAZADO por REQ-1103** (se publicó en #243; el PO cambió la regla el 7 nov 2026, 06:06) |
| REQ-1100 | (tabla vieja) | — | EN CURSO (test verde; falta humo del PR y OK del PO) |
| REQ-1101 | (tabla vieja) | — | EN CURSO (test verde; falta humo del PR y OK del PO) |
| REQ-1103 | (tabla vieja) | — | EN CURSO (test verde; falta humo del PR y OK del PO) |
| REQ-1240 | (tabla vieja) | — | EN CURSO (test verde; falta humo del PR y OK del PO) |
| REQ-1241 | (tabla vieja) | — | EN CURSO (test verde; falta humo del PR y OK del PO) |
| REQ-1242 | (tabla vieja) | — | EN CURSO (test verde; falta humo del PR y OK del PO) |
| REQ-1243 | (tabla vieja) | — | EN CURSO (test verde; falta humo del PR y OK del PO) |
| REQ-1244 | (tabla vieja) | — | EN CURSO (test verde; falta humo del PR y OK del PO) |
| REQ-1245 | (tabla vieja) | — | EN CURSO (test verde; falta humo del PR y OK del PO) |
| REQ-1246 | (tabla vieja) | — | EN CURSO (test verde; falta humo del PR y OK del PO) |
| REQ-1250 | (tabla vieja) | — | EN CURSO (test verde; falta humo del PR y OK del PO) |
| REQ-1251 | (tabla vieja) | — | EN CURSO (test verde; falta humo del PR y OK del PO) |
| REQ-1252 | (tabla vieja) | — | EN CURSO (test verde; falta la revisión del PO) · Qué falta (inventario frente 5, 22-11-2026, 5.º lote): 2 pruebas verdes hoy (`src/taxonomy/lib/tour-visita-caminata.test.ts`); `dudas.csv` tiene 883 filas; falta la revis |
| REQ-1253 | (tabla vieja) | — | EN CURSO (test verde; falta humo del PR y OK del PO) |
| REQ-1256 | (tabla vieja) | — | EN CURSO (test verde; falta humo del PR y OK del PO) |
| REQ-1260 | (tabla vieja) | — | EN CURSO (test verde; falta humo del PR y OK del PO) |
| REQ-1261 | (tabla vieja) | — | EN CURSO (test verde; falta humo del PR y OK del PO) |
| REQ-1262 | (tabla vieja) | — | EN CURSO (test verde; falta humo del PR y OK del PO) |
| REQ-1264 | (tabla vieja) | — | EN CURSO (test verde; falta humo del PR y OK del PO) |
| REQ-1254 | (tabla vieja) | — | EN CURSO (test verde; falta humo del PR y OK del PO) |
| REQ-1255 | (tabla vieja) | — | EN CURSO (test verde; falta humo del PR y OK del PO) |
| REQ-1290 | (tabla vieja) | — | EN CURSO (test verde; falta humo del PR y OK del PO) |
| REQ-1291 | (tabla vieja) | — | EN CURSO (14 nov 2026: código en main desde el PR #385 (12 nov) y publicado tras PROVEEDORES_MILA_ON apagada; 92 tests de src/proveedores y `npm run build` verdes en esta sesión; falta encender la bandera, REQ-1655) · Qu |
| REQ-1292 | (tabla vieja) | — | EN CURSO (borrador en docs/proveedores/borrador-directorio-2026-11-07.md; OK del PO el 11 nov 13:11 (REQ-1653); falta la carga, REQ-1656) |
| REQ-1293 | (tabla vieja) | — | EN CURSO (14 nov 2026: código en main desde el PR #385 (12 nov) y publicado tras PROVEEDORES_MILA_ON apagada; 92 tests de src/proveedores y `npm run build` verdes en esta sesión; falta encender la bandera, REQ-1655) · Qu |
| REQ-1295 | (tabla vieja) | — | EN CURSO (14 nov 2026: código en main desde el PR #385 (12 nov) y publicado tras PROVEEDORES_MILA_ON apagada; 92 tests de src/proveedores y `npm run build` verdes en esta sesión; falta encender la bandera, REQ-1655) · Qu |
| REQ-1296 | (tabla vieja) | — | EN CURSO (14 nov 2026: código en main desde el PR #385 (12 nov) y publicado tras PROVEEDORES_MILA_ON apagada; 92 tests de src/proveedores y `npm run build` verdes en esta sesión; falta encender la bandera, REQ-1655) · Qu |
| REQ-1297 | (tabla vieja) | — | EN CURSO (14 nov 2026: código en main desde el PR #385 (12 nov) y publicado tras PROVEEDORES_MILA_ON apagada; 92 tests de src/proveedores y `npm run build` verdes en esta sesión; falta encender la bandera, REQ-1655) · Qu |
| REQ-1298 | (tabla vieja) | — | EN CURSO (14 nov 2026: código en main desde el PR #385 (12 nov) y publicado tras PROVEEDORES_MILA_ON apagada; 92 tests de src/proveedores y `npm run build` verdes en esta sesión; falta encender la bandera, REQ-1655) · Qu |
| REQ-1299 | (tabla vieja) | — | EN CURSO (14 nov 2026: código en main desde el PR #385 (12 nov) y publicado tras PROVEEDORES_MILA_ON apagada; 92 tests de src/proveedores y `npm run build` verdes en esta sesión; falta encender la bandera, REQ-1655) · Qu |
| REQ-1645 | (tabla vieja) | — | PENDIENTE · Qué falta (inventario frente 5, 20-11-2026, 2.º lote): igual que REQ-1644: tarea del PO (primer correo con copia a comercial@) y REQ-1657 cerrado (PR #575 abierto). |
| REQ-1646 | (tabla vieja) | — | PENDIENTE · Qué falta (inventario frente 5, 20-11-2026, 2.º lote): igual que REQ-1644: tarea del PO (primer correo con copia a comercial@) y REQ-1657 cerrado (PR #575 abierto). |
| REQ-1569 | (tabla vieja) | — | PENDIENTE: plantilla de Meta, candado (la envía a aprobación el PO); el canal ya existe (REQ-1663 encendido el 17-11-2026), así que falta redactarla y mandarla a aprobación (17-11-2026, constructora) |
| REQ-1265 | (tabla vieja) | — | EN CURSO (test verde; falta humo del PR y OK del PO) |
| REQ-1306 | VALIDACIÓN | — | EN CURSO (revisión REQ-1604, 12-11 23:5x UTC: #135 fusionado el 12-11 04:21 UTC con humo verde; deploy 43154278943 verde; en main `ARMA_TU_VIAJE_ENABLED`="true" y `CART_PAYMENTS_ENABLED`="false". Faltan, según el PO 11-1 |
| REQ-1314 | DEFINICIÓN | — | PENDIENTE (solo `STRIPE_HOLD_ENABLED`, en "false" en main; falta la definición del PO) |
| REQ-1316 | DATOS | — | EN CURSO (revisión 17-11-2026, constructora): sin marca `// REQ-1316` en src (es DATOS); el script y el workflow del backfill existen con pruebas (REQ-767, REQ-775 `src/ingest/backfill.test.ts`) pero el workflow «Respald |
| REQ-1317 | DATOS | — | PENDIENTE · Qué falta (inventario frente 5, 20-11-2026, 2.º lote): existe el contrato del diccionario (`src/taxonomy/data/contrato-diccionario.json` y su test); faltan los ~43 lotes revisados a mano, y el lote de dificul |
| REQ-1328 | VALIDACIÓN | — | PENDIENTE |
| REQ-1331 | DEFINICIÓN | — | PENDIENTE |
| REQ-1332 | DEFINICIÓN | — | PENDIENTE |
| REQ-1333 | DEFINICIÓN | — | PENDIENTE |
| REQ-1334 | DEFINICIÓN | — | PENDIENTE |
| REQ-1335 | DEFINICIÓN | — | PENDIENTE |
| REQ-1336 | DEFINICIÓN | — | PENDIENTE |
| REQ-1337 | VALIDACIÓN | — | PENDIENTE |
| REQ-1338 | CÓDIGO | — | PENDIENTE · Qué falta (inventario frente 5, 20-11-2026, 2.º lote): la fila no lista los 53 folios del 7-11; falta reconstruir esa lista o pasarlo a REEMPLAZADO por la auditoría diaria (`vitest -t "REQ-"` y huérfanos) que |
| REQ-1339 | DEFINICIÓN | — | PENDIENTE |
| REQ-1353 | VALIDACIÓN | — | EN CURSO (PO 11-11: «ok a todo»; #216, #229, #238 y #249 cerrados el 11-11; falta borrar la rama `diag/viajes-conteo`: el proxy de la sesión no permite borrar ramas, la borra el PO en GitHub) |
| REQ-1626 | CÓDIGO | — | EN CURSO (test verde; falta PR y OK del PO) |
| REQ-1627 | CÓDIGO | — | EN CURSO (test verde; falta PR y OK del PO) |
| REQ-1628 | DEFINICIÓN | — | PENDIENTE |
| REQ-1379 | VALIDACIÓN | — | EN CURSO (falta OK del PO) |
| REQ-1383 | DEFINICIÓN | — | APROBADO (registrar en la matriz) |
| REQ-1384 | DEFINICIÓN | — | APROBADO |
| REQ-1385 | DEFINICIÓN | — | APROBADO |
| REQ-1386 | DEFINICIÓN | — | APROBADO |
| REQ-1391 | VALIDACIÓN | — | PENDIENTE |
| REQ-1522 | VALIDACIÓN | — | PENDIENTE |
| REQ-1524 | VALIDACIÓN | — | PENDIENTE |
| REQ-1525 | VALIDACIÓN | — | PENDIENTE |
| REQ-3427 | DEFINICIÓN | — | APROBADO (desbloquea los periodos de REQ-1388 para India) |
| REQ-3455 | DEFINICIÓN | — | APROBADO (definición; construcción con los complementos) |
| REQ-1420 | CÓDIGO | — | EN CURSO (test verde; falta humo del PR y OK del PO) |
| REQ-1402 a REQ-1409 | (tabla vieja) | — | NO VERIFICADO: sin registro en el archivo ni commit identificado; quedan como RETRO sin caracterizar hasta que el PO o una sesión identifique a qué código corresponden (decisión del PO: cerrar como CANCELADO o caracteriz |
| REQ-1541 | CÓDIGO | — | EN CURSO (bandera `TANGOL_ENABLED` apagada; el código ya está en `main` con #367/fd29f96. Falta preview con la bandera encendida, humo verde y OK del PO) |
| REQ-1542 | CÓDIGO | — | EN CURSO (bandera `TANGOL_ENABLED` apagada; el código ya está en `main` con #367/fd29f96. Falta preview con la bandera encendida, humo verde y OK del PO) |
| REQ-1543 | CÓDIGO | — | EN CURSO (bandera `TANGOL_ENABLED` apagada; el código ya está en `main` con #367/fd29f96. Falta preview con la bandera encendida, humo verde y OK del PO) |
| REQ-1548 | (tabla vieja) | — | PENDIENTE · Qué falta (inventario frente 5, 20-11-2026, 2.º lote): `src/tangol/api.ts` ya en main; el plan y los gates de la reserva (ola 4) están en el PR #553, para firma, sin merge: falta la firma del PO. |
| REQ-1550 | CÓDIGO | — | EN CURSO (tests verdes, 4/4 corridos el 12 nov; probado en vivo en la pasarela el 11 nov con el inventario. #367 YA está fusionado en `main` (fd29f96): lo que falta es encender `TANGOL_ENABLED` con preview, humo y OK del |
| REQ-1551 | CÓDIGO | — | EN CURSO (tests verdes, 6/6 corridos el 12 nov; en la pasarela desde el 11 nov, `/health` ok. #367 YA está fusionado en `main` (fd29f96): lo que falta es encender `TANGOL_ENABLED` con preview, humo y OK del PO) |
| REQ-1573 | VALIDACIÓN | — | CUMPLIDO (PO, 11 nov 2026 15:13 CDMX: «ya tenemos confirmacion de marca blanca vamos para adelante»; falta guardar el correo de Tangol como evidencia en el expediente) |
| REQ-1620 | DEFINICIÓN | — | CUMPLIDO (respuesta literal del PO; pendiente de que avise si la otra sesión dejó algo) |
| REQ-3312 | PRUEBA | — | EN CURSO (4 pruebas en verde; falta humo del PR y OK del PO) |
| REQ-3443 | CÓDIGO | — | EN CURSO (9 pruebas en verde; sin conectar, gates G1-G4 del PO) · Qué falta (inventario frente 5, 22-11-2026, 5.º lote): 4 pruebas verdes hoy con el folio (`src/tours/lib/date-availability.test.ts`); no está conectada a  |
| REQ-3323 | CÓDIGO | — | EN CURSO (3 pruebas en verde; falta humo del PR y OK del PO) |
| REQ-1604 | TAREA | — | EN CURSO (tarea programada creada el 11-11) · Qué falta (inventario frente 5, 23-11-2026, 6.º lote; conteos = pruebas con el folio en el nombre en la suite completa de hoy, 4,640 verdes / 0 rojas): la tarea programada «C |
| REQ-3391 | CÓDIGO | — | EN CURSO (13 nov 2026: zoefel-mila REQ-037, PR #209 borrador: pieza pura `src/catalogo/lib/accesosRapidos.js` con tests verdes en tests/catalogo/journey-piezas.test.js; falta conectarla tras bandera apagada y lo de Meta, |
| REQ-3400 | CÓDIGO | — | EN CURSO (13 nov 2026: zoefel-mila REQ-036, PR #209 borrador: pieza pura `src/catalogo/lib/copiarFolio.js` con tests verdes en tests/catalogo/journey-piezas.test.js; falta conectarla tras bandera apagada y lo de Meta, qu |
| REQ-3405 | CÓDIGO | — | EN CURSO (13 nov 2026: zoefel-mila REQ-040, PR #209 borrador: pieza pura `src/catalogo/lib/codigoAcceso.js` con tests verdes en tests/catalogo/journey-piezas.test.js; falta conectarla tras bandera apagada y lo de Meta, q |
| REQ-3425 | DEFINICIÓN | — | PENDIENTE |
| REQ-3433 | DEFINICIÓN | — | PENDIENTE |
| REQ-3511 | CÓDIGO | — | CUMPLIDO (PR #504, b1dbb494, y el reintento por tanda del PR #506, 09ed1b64, fusionados en main el 13 nov 2026. Falta volver a correr «Limpieza de taxonomía (INC-015)» con la casilla «Borrar en producción» marcada: la co |
| REQ-3484 | CÓDIGO | — | EN CURSO (pruebas en verde; PR) · Qué falta (inventario frente 5, 1-12-2026, 8.º lote): el estado «PR» está desfasado: el código está en main (`src/payments/hold-sweep.ts`, `src/payments/lib/hold-notices.ts`, `src/app/ap |
| REQ-3519 | CÓDIGO | — | CUMPLIDO en código (test verde). Pendiente: la primera corrida real del workflow «Tangol sync de tours» con la casilla de escritura; es carga de datos a R2 privado y D1 (candado del PO) (17-11-2026 (constructora, REQ-107 |
| REQ-3482 | CÓDIGO | — | EN CURSO (pruebas en verde; PR) · Qué falta (inventario frente 5, 22-11-2026, 5.º lote): 22 pruebas verdes hoy; código en main (`src/payments/hold.ts`); `STRIPE_HOLD_ENABLED` en "false" (`wrangler.jsonc:144`); falta ence |
| REQ-3483 | CÓDIGO | — | EN CURSO (pruebas en verde; PR) · Qué falta (inventario frente 5, 22-11-2026, 5.º lote): 27 pruebas verdes hoy; código en main (`src/payments/settle.ts`); depende de la misma `STRIPE_HOLD_ENABLED` en "false"; falta su en |
| REQ-10534 | DATOS | — | EN CURSO (ensayo del 14 nov con los originales bajados de Gmail a tmp/: Exotic 15/15, Turismo Asiático 11/11, Destino Colombia 10/10, Fantástica China 51/51, Extime 179/179 con renglón del Excel, regla en `matchDocument` |
| REQ-10576 | DATOS | — | PENDIENTE (fuente firmada 17-11-2026, REQ-10761: respuesta OCTO como original; construir el guardado en R2 y la liga en D1 con tests, siguiente corrida) · Qué falta (inventario frente 5, 22-11-2026, 4.º lote): construir  |
| REQ-10640 | DEFINICIÓN | — | EN CURSO (tablero creado el 14 nov 2026; se mantiene en cada cierre) |
| REQ-10643 | CÓDIGO | — | PENDIENTE · Qué falta (inventario frente 5, 20-11-2026, 2.º lote): espera ola 13 y el candado de pagos del PO (OK uno por uno). |
| REQ-10644 | DEFINICIÓN | — | PENDIENTE (definición del PO dada el 15-11-2026; falta el código en su ola, tras bandera apagada) |
| REQ-10645 | DEFINICIÓN | — | PENDIENTE (falta la definición del PO) |
| REQ-10648 | CÓDIGO | — | CUMPLIDO (8 pruebas verdes el 14 nov 2026, `npx vitest run src/proveedores/lib/preguntas.test.ts`; falta conectar `diario.ts` y `entrante.ts` en su PR y el merge con OK del PO) |
| REQ-10665 | CÓDIGO | — | PENDIENTE · Qué falta (inventario frente 5, 20-11-2026, 2.º lote): sin construir: `src/scripts/smoke.ts` todavía no registra la respuesta principal ni las peticiones abiertas al vencer (INC-024 §3); la fila pide OK del P |
| REQ-10668 | DEFINICIÓN | — | PENDIENTE (plan para firma en `docs/plan-actualizacion-diaria-2026-11.md`) |
| REQ-10670 | DEFINICIÓN | — | PENDIENTE (plan para firma) |
| REQ-10681 | CÓDIGO | — | PENDIENTE · Qué falta (inventario frente 5, 20-11-2026, 2.º lote): en código `armarCorreo` (`src/proveedores/lib/correo.ts`) ya pone en cc `COPIAS` (las dos cuentas de Travel Puzzle) en todo correo a proveedor y los borr |
| REQ-10683 | DEFINICIÓN | — | EN CURSO (15 nov 2026: folios de este chat registrados; revisora de Travel Puzzle ampliada; skill de trazabilidad propuesto al PO) |
| REQ-10684 | DEFINICIÓN | — | PENDIENTE (definición del PO citada; falta el código, ola D6 del plan de actualización diaria) |
| REQ-10690 | DEFINICIÓN | — | EN CURSO (15 nov 2026: 8 de 16 expedientes: Extime (revisor) y, con las 11 secciones y sin datos confidenciales, Tangol primero (decisión 52) y luego Big Bus, Destino Colombia, Exotic Escapes, Fantástica China, Inca Worl |
| REQ-10700 | DEFINICIÓN | — | EN CURSO (aplicado en `src/taxonomy/data/dictionary.json`, `src/taxonomy/lib/filters.ts` y `src/trips/lib/copy.ts`; prueba `src/taxonomy/lib/actividades.test.ts` en verde; publicado en #600 y verificado en producción el  |
| REQ-10717 | DEFINICIÓN | — | EN CURSO (regla en CLAUDE.md; barrido: Extime y Tangol hechos; faltan los demás proveedores) |
| REQ-10718 | DEFINICIÓN | — | PENDIENTE (definición del PO citada; falta el plan) |
| REQ-10722 | DEFINICIÓN | — | EN CURSO (tarea creada; primera corrida el 16-11-2026) |
| REQ-10742 | CÓDIGO | — | EN CURSO (6 casos revisados a mano en `docs/dependencias-detenidas.md`; inventario completo pedido por el PO el 16-11-2026 16:17 CDMX, «Haz lista exhaiustiva», en `docs/dependencias-detenidas-inventario.md`: 509 folios s |
| REQ-10743 | DEFINICIÓN | — | CUMPLIDO (definición escrita en `CLAUDE.md` y en la tarea «Constructora cada 6 h»; falta la misma sección en el `CLAUDE.md` de `zoefel-mila`) |
| REQ-10754 | DATOS | — | PENDIENTE (medición hecha; fuente de respaldo por proponer en el PR) · Qué falta (inventario frente 5, 22-11-2026, 4.º lote): REQ-10740 ya usa GeoNames y la mediana de los puntos de encuentro (`src/scripts/geo-coordenada |
| REQ-10749 | CÓDIGO | — | CUMPLIDO en código (17-11-2026: `originals.test.ts` 2 pruebas nuevas, suite ingest+taxonomy 667 verdes; los 179 huecos de Extime salen de `contrato-huecos.json`). Lista antes/después en `docs/taxonomia/reclasificacion-ag |
| REQ-10760 | CÓDIGO | — | EN CURSO (17-11-2026): correo de confirmación en es/en con la línea «Antes del tour (48 h y el mismo día) te recordamos por correo el punto de encuentro y la hora; si necesitas algo antes, escríbenos por WhatsApp» (2 pru |
| REQ-10787 | DEFINICIÓN | — | PENDIENTE |
| REQ-10799 | DEFINICIÓN | — | PENDIENTE |
| REQ-10801 | DEFINICIÓN | — | PENDIENTE |
| REQ-10806 | CÓDIGO | — | PENDIENTE · Qué falta (inventario frente 5, 21-11-2026, 3.er lote): sin código en este repo: es un PR en zoefel-mila con el mensaje §N y conversaciones de prueba (ranura Fable, ola 11) y, para el número real, la firma de |
| REQ-10807 | DEFINICIÓN | — | PENDIENTE |
| REQ-10813 | DATOS | — | EN CURSO (21-11-2026, constructora Fable 14:38: script `src/scripts/carga-preguntas.ts` que SIMULA por defecto (SQL de carga, respaldo de solo lectura y regreso a `'[]'` en tmp/), lista inicial `PREGUNTAS_INICIALES` de l |
| REQ-10906 | DEFINICIÓN | — | EN CURSO (cruce de imports hecho el 26-11-2026; falta el cruce con los documentos confidenciales que pasa el PO) |
| REQ-10909 | DEFINICIÓN | — | CUMPLIDO la decisión (PO, 26 nov 2026); PENDIENTE la pregunta en el seguimiento (el correo lo manda el PO; candado de correos a proveedores) |
| REQ-10910 | CÓDIGO | — | CUMPLIDO en código (26-11-2026, constructora Fable: `src/ficha/lib/mobile-bar.test.ts` 2 pruebas rojo → verde; `mobileBarView` puro + `MobileBar` sin hooks; el panel lleva el ancla `#reserva`; tsc 0). Se ve en la plantil |
| REQ-10911 | VALIDACIÓN | — | PENDIENTE |
| REQ-10919 | DEFINICIÓN | — | PENDIENTE (decisión) |
| REQ-10941 | DEFINICIÓN | — | PENDIENTE (decisión) |
| REQ-10942 | VALIDACIÓN | — | EN CURSO |
| REQ-10952 | CÓDIGO | — | EN CURSO (27-11-2026, constructora Fable, PR 1: `src/booking/lib/flow.ts` puro: `bookingFlowUnicoOn` (bandera `BOOKING_FLOW_UNICO_ENABLED` en "false" en `wrangler.jsonc`, tres valores como REQ-10859) y `bookingFlow` (pas |
| REQ-10944 | CÓDIGO | — | EN CURSO (2-12-2026, constructora Fable): migración `migrations/0036_tour_option.sql` en main (#785) con `src/tangol/migration-0036.test.ts` 4/4 (columnas y tipos, unicidad (tourId, code), llave foránea con borrado en ca |
| REQ-11002 | CÓDIGO | — | PENDIENTE (Fase 2 aprobada: «Autopilot + OK visual», PO, 4-12-2026 ~14:00 CDMX, revisión punto por punto con opción múltiple (frente #888)); firmado «Plan ya, ejecutar tras ola 1»: el plan se entrega para firma antes de  |
| REQ-11010 | CÓDIGO | — | PENDIENTE (Fase 2 aprobada: «Autopilot + OK visual», PO, 4-12-2026 ~14:00 CDMX, revisión punto por punto con opción múltiple (frente #888)); panel: lo hace el agente con Chrome del PO («Yo con tu Chrome») |
| REQ-11019 | CÓDIGO | — | PENDIENTE (Fase 2 aprobada: «Autopilot + OK visual», PO, 4-12-2026 ~14:00 CDMX, revisión punto por punto con opción múltiple (frente #888)); valores: los carga el agente con Chrome del PO sin escribirlos en el chat |
| REQ-11039 | CÓDIGO | — | PENDIENTE (Fase 2 aprobada: «Autopilot + OK visual», PO, 4-12-2026 ~14:00 CDMX, revisión punto por punto con opción múltiple (frente #888)); valores: los carga el agente con Chrome del PO sin escribirlos en el chat |

## Depende de otro folio sin cerrar (100)

| Folio | Tipo | Depende de | Estado |
|---|---|---|---|
| REQ-1647 | (tabla vieja) | REQ-1639 | PENDIENTE · Qué falta (inventario frente 5, 1-12-2026, 8.º lote): espera REQ-1639 (el PO comparte el marker de Travelpayouts; `TRAVELPAYOUTS_MARKER` no existe hoy en `wrangler.jsonc`); después falta construir el adaptado |
| REQ-1649 | (tabla vieja) | REQ-1538 | PENDIENTE · Qué falta (inventario frente 5, 1-12-2026, 8.º lote): espera REQ-1538 (tarea del PO: unirse a los programas); después falta construir la reserva por la API de GetTransfer. |
| REQ-1650 | (tabla vieja) | REQ-1640, REQ-1641 | PENDIENTE · Qué falta (inventario frente 5, 1-12-2026, 8.º lote): espera REQ-1640 y REQ-1641 (tareas del PO: cuentas de partner en Viator y GetYourGuide); después falta construir la reserva por API. |
| REQ-1655 | (tabla vieja) | REQ-1658 | EN CURSO (14 nov 2026: bandera encendida en wrangler.jsonc con OK del PO «A) Sí, enciéndela»; falta el primer recordatorio real con copia al PO, que solo sale después de que el PO mande el primer correo a ese proveedor) |
| REQ-1662 | (tabla vieja) | REQ-1655 | PENDIENTE |
| REQ-1568 | (tabla vieja) | REQ-1569 | EN CURSO |
| REQ-1305 | BANDERA | REQ-1316 | PENDIENTE |
| REQ-1310 | BANDERA | REQ-1322 | EN CURSO (Facebook encendida: #293, deploy 42561967397 verde, 8-11; Instagram encendida: #301, deploy 42577832647 verde, 9-11; falta `SOCIAL_LINKEDIN_ENABLED`, que espera REQ-1322 y REQ-1356) |
| REQ-1311 | BANDERA | REQ-1323 | BLOQUEADO |
| REQ-1313 | BANDERA | REQ-1323 | BLOQUEADO (las dos que quedan en "false" en main; esperan la revisión del abogado, REQ-1323) |
| REQ-1342 | VALIDACIÓN | REQ-1316 | PENDIENTE |
| REQ-1350 | DEFINICIÓN | REQ-1348 | PENDIENTE |
| REQ-1351 | CÓDIGO | REQ-1348 | PENDIENTE |
| REQ-1352 | TAREA-PO | REQ-1316 | PENDIENTE |
| REQ-1356 | VALIDACIÓN | REQ-1322 | PENDIENTE |
| REQ-1675 | DEFINICIÓN | REQ-1381 | EN CURSO (decisión del PO, 12 nov 2026, respuesta literal: «Partiendo de lo que envío. opunto medio B y pedirles que nos conmopartan los casos de uso que apliquen con sus proveedores para incluirlo en los t y condiciones |
| REQ-3343 | CÓDIGO | REQ-1675, REQ-1368 | BLOQUEADO (espera los casos por escrito de Fantástica China) |
| REQ-3345 | DEFINICIÓN | REQ-1381 | PENDIENTE (falta la decisión del PO sobre el diseño y el plan do-plan) |
| REQ-1368 | VALIDACIÓN | REQ-1363, REQ-1364, REQ-1365, REQ-1366, REQ-1367, REQ-1675 | PENDIENTE |
| REQ-1372 | CÓDIGO | REQ-1371 | PENDIENTE |
| REQ-1380 | VALIDACIÓN | REQ-1375 | EN CURSO |
| REQ-1381 | VALIDACIÓN | REQ-1380 | PENDIENTE |
| REQ-1382 | TAREA-PO | REQ-1381 | PENDIENTE (la firma sigue tras REQ-1381. El borrador r6118754695789496924 del hilo de Exotic, 12 nov 00:37 UTC, sigue sin enviar; Exotic propuso reunión el 18 nov (REQ-1363); Corrida 12 nov 2026 18:54 UTC) |
| REQ-1387 | DEFINICIÓN | REQ-1376 | APROBADO |
| REQ-1389 | BANDERA | REQ-1388 | PENDIENTE |
| REQ-1390 | CÓDIGO | REQ-1389 | PENDIENTE (plan sin firmar) |
| REQ-1523 | VALIDACIÓN | REQ-1366 | PENDIENTE (el correo de claulet@ del 11 nov 2026 23:54 UTC ya le dice a Rositsa: «We will only offer the products we can book on the partner platform». El OK del PO para fijar la regla en código (REQ-1607) sigue sin regi |
| REQ-1529 | DEFINICIÓN | REQ-1366 | PENDIENTE (los siguientes pasos de Ventrata OCTO se preguntaron el 11 nov 2026 23:54 UTC, punto 8; sin respuesta; falta guardar la autorización en docs/bigbus/; Corrida 12 nov 2026 00:54 UTC) |
| REQ-1607 | CÓDIGO | REQ-1523 | BLOQUEADO (espera OK del PO) |
| REQ-3459 | DEFINICIÓN | REQ-1572 | PENDIENTE (espera decisión del PO. Hay un borrador sin enviar r8490216246750404090 a hernan@tangol.com, 12 nov 2026 17:47 UTC; no se envía sin OK del PO; Corrida 12 nov 2026 18:54 UTC) |
| REQ-1404 | VALIDACIÓN | REQ-1364 | PENDIENTE (Beibei ya contestó en el hilo nuevo el 12 nov 2026 04:51 UTC; el borrador viejo r-4532302810611949390 sigue en Gmail y quedó superado. Falta que el PO confirme que se descarta: un solo borrador vigente, REQ-15 |
| REQ-1405 | VALIDACIÓN | REQ-1370 | PENDIENTE |
| REQ-3426 | DEFINICIÓN | REQ-1389 | APROBADO (definición; construcción con REQ-1388 a REQ-1390) |
| REQ-3439 | DEFINICIÓN | REQ-1404 | APROBADO (definición) |
| REQ-3454 | DEFINICIÓN | REQ-3443 | EN CURSO (plan firmado G1–G5 en `docs/plan-calendario-proveedores-pdf.md`, PR #446. Ola 1 de código en la rama `feat/calendario-proveedores-pdf`: esquema con vigencia, días por periodo, recargos que se suman por opción y |
| REQ-3456 | DEFINICIÓN | REQ-3454 | APROBADO (definición; construcción con el plan do-plan de REQ-3454) |
| REQ-1411 | VALIDACIÓN | REQ-1382 | SIN VERIFICAR |
| REQ-1421 | CÓDIGO | REQ-1420 | EN CURSO (PR abierto: 12 temas activos en el diccionario, índice v6, `?tema=` filtra y conteos sin ceros; tests `facets`, `query-temas`, `MoreFilters` verdes; merge del PO) |
| REQ-1422 | CÓDIGO | REQ-1421 | EN CURSO (PR abierto: `?atrib=` con cómo te mueves, nocturno, entrada incluida, día completo, en español y con vuelo; tests verdes; merge del PO) |
| REQ-3446 | CÓDIGO | REQ-1291 | BLOQUEADO |
| REQ-3448 | TAREA-PO | REQ-3430 | PENDIENTE |
| REQ-1609 | CÓDIGO | REQ-1075 | EN CURSO |
| REQ-1570 | CÓDIGO | REQ-1548 | PENDIENTE |
| REQ-1571 | CÓDIGO | REQ-1548 | PENDIENTE |
| REQ-3334 | CÓDIGO | REQ-3333 | EN CURSO |
| REQ-3335 | CÓDIGO | REQ-3333 | EN CURSO |
| REQ-3339 | CÓDIGO | REQ-3338 | PENDIENTE |
| REQ-3340 | DATOS | REQ-3338 | EN CURSO (25 guías en inglés validadas en el PR de la ola 1; el blog va en la ola 3) |
| REQ-3444 | CÓDIGO | REQ-3443 | EN CURSO (pruebas en verde) |
| REQ-3445 | PRUEBA | REQ-3443 | EN CURSO (pruebas en verde) |
| REQ-3458 | CÓDIGO | REQ-601 | EN CURSO (PR abierto; el merge es del PO) |
| REQ-3450 | CÓDIGO | REQ-3449 | EN CURSO · Qué falta (inventario frente 5, 23-11-2026, 6.º lote; conteos = pruebas con el folio en el nombre en la suite completa de hoy, 4,640 verdes / 0 rojas): 4 pruebas verdes hoy; código en main con REQ-3449 y 3451  |
| REQ-3329 | BANDERA | REQ-3330, REQ-3331 | PENDIENTE |
| REQ-3331 | TAREA-PO | REQ-3330 | PENDIENTE |
| REQ-3332 | DATOS | REQ-1607, REQ-1523 | BLOQUEADO |
| REQ-3356 | CÓDIGO | REQ-3357 | EN CURSO (12 nov 2026: /api/agente/cliente con tests verdes, tras AGENTE_CLIENTES_ON apagada) · Registrada en main el 26-11-2026 (auditoría Fable 02:38): el folio se cita en código de zoefel-mila y su fila vivía solo en  |
| REQ-3424 | VALIDACIÓN | REQ-3330 | PENDIENTE |
| REQ-3437 | VALIDACIÓN | REQ-3330, REQ-3331 | PENDIENTE |
| REQ-3442 | DATOS | REQ-3441 | EN CURSO |
| REQ-3461 | CÓDIGO | REQ-1623 | CUMPLIDO (23 pruebas verdes en `src/catalog/lib/sql.test.ts`; falta merge y el OK del PO para aplicar la 0026) |
| REQ-3527 | CÓDIGO | REQ-3526 | EN CURSO |
| REQ-3528 | CÓDIGO | REQ-3527 | EN CURSO |
| REQ-3537 | CÓDIGO | REQ-3527 | EN CURSO (tests verdes; PR abierto, falta humo y merge del PO) |
| REQ-3538 | CÓDIGO | REQ-3537 | EN CURSO (tests verdes; PR abierto, falta humo y merge del PO) |
| REQ-10514 | CÓDIGO | REQ-10512 | EN CURSO |
| REQ-10520 | CÓDIGO | REQ-1609 | EN CURSO (tests verdes; PR) |
| REQ-10535 | CÓDIGO | REQ-10534 | PENDIENTE |
| REQ-10669 | DEFINICIÓN | REQ-3511 | PENDIENTE (plan para firma) |
| REQ-10691 | DEFINICIÓN | REQ-10690 | CUMPLIDO como definición (15 nov 2026, firma del PO); el código queda PENDIENTE con folios propios al construir cada conector |
| REQ-10692 | TAREA | REQ-10691 | EN CURSO (15 nov 2026: expediente creado por el revisor, secciones 1–7 llenas sin datos confidenciales; pendientes 1–5 abiertos) |
| REQ-10724 | TAREA-PO | REQ-1638, REQ-1537 | PENDIENTE |
| REQ-10727 | DEFINICIÓN | REQ-3454 | APROBADO (definición) |
| REQ-10733 | DEFINICIÓN | REQ-10728 | APROBADO (definición); regla en `src/taxonomy/lib/incluido-cantidad.ts` con prueba verde; falta mostrar la etiqueta en la ficha. Mostrada en la ficha el 17-11-2026 (`incluido-ficha.ts`, prueba REQ-10733: «Autobús turísti |
| REQ-10744 | CÓDIGO | REQ-10731 | CUMPLIDO en código (16-11-2026 17:59 CDMX: 8 pruebas en verde, `npx vitest run src/taxonomy/aviso-tipo-nuevo.test.ts`; tsc en verde); falta cargar el secreto y encender la bandera (REQ-10731) |
| REQ-10850 | CÓDIGO | REQ-10813 | EN CURSO (21-11-2026 16:04 CDMX: candado construido, `src/proveedores/lib/preguntas-carga.test.ts` 11 verdes, `src/proveedores` 141 verdes, tsc limpio; revisión completa hecha el 21-11-2026 16:11 CDMX para 6 de los 7 (Bi |
| REQ-10870 | CÓDIGO | REQ-10859 | EN CURSO (24-11-2026, constructora Fable 2:38: `npx vitest run src/ficha src/trips/ficha-ld.test.ts src/components/ficha` 221/221; humo del PR #741 con la plantilla montada en preview, 152 cargas sin errores; revisión vi |
| REQ-10872 | CÓDIGO | REQ-10870, REQ-1349 | EN CURSO (24-11-2026, constructora Fable 14:38: `src/ficha/lib/trip-city.test.ts` 4/4, `src/ficha/trip-city.test.ts` 3/3, `src/ficha/page.test.ts` +1 (11/11); tsc 0) |
| REQ-10914 | CÓDIGO | REQ-3454 | PENDIENTE |
| REQ-10915 | CÓDIGO | REQ-10889 | PENDIENTE |
| REQ-10918 | CÓDIGO | REQ-10907 | PENDIENTE |
| REQ-10920 | DATOS | REQ-10913 | PENDIENTE |
| REQ-10925 | CÓDIGO | REQ-10911 | CUMPLIDO en código (3-12-2026, constructora Fable): horario: `freetourSchedule` en `src/ficha/adapters/freetour.ts` lee `availabilityRules.options[].startTime` con `departureTimes` de `tours/lib/practical-info.ts` (la mi |
| REQ-10885 | DEFINICIÓN | REQ-10670, REQ-10684 | EN CURSO (26-11-2026: plan `docs/plan-cambios-proveedores-sin-api-2026-11.md` firmado desde su creación, REQ-10886; frente #586; PR 1 = REQ-10887) |
| REQ-10926 | CÓDIGO | REQ-10914 | PENDIENTE |
| REQ-10928 | CÓDIGO | REQ-10910 | PENDIENTE |
| REQ-10932 | CÓDIGO | REQ-10889 | PENDIENTE |
| REQ-10934 | VALIDACIÓN | REQ-10926 | PENDIENTE |
| REQ-10935 | CÓDIGO | REQ-10916 | PENDIENTE |
| REQ-10936 | CÓDIGO | REQ-10913, REQ-10917 | PENDIENTE |
| REQ-10939 | CÓDIGO | REQ-10905 | PENDIENTE |
| REQ-10956 | DEFINICIÓN | REQ-1560 | EN CURSO (opción A elegida por el PO el 1-12-2026; corrección en código, verificación §4 pendiente. 27-11-2026: incidente registrado con evidencia; relanzamiento único aplicado al deploy de #781, verde; decisión A/B/C pe |
| REQ-10985 | DEFINICIÓN | REQ-10976, REQ-10850 | PENDIENTE (#681 sigue en borrador; ranura Fable) |
| REQ-10986 | VALIDACIÓN | REQ-3482, REQ-3484, REQ-11081 | EN CURSO (2-12-2026: BLOQUEADO, el código lee un solo `STRIPE_SECRET_KEY`; 5-12-2026, firma 2 del PO «Construir prueba automática» (`claude/firmas-po-2026-12-05.md`): la prueba corre sola en GitHub Actions con REQ-11081  |
| REQ-10559 | CÓDIGO | REQ-10558 | BLOQUEADO (igual que REQ-10558: sin el esquema de las respuestas no hay Zod que escribir. Los enumerables ya están en `docs/plan-reservas-tangol-2026-11.md` §11) |
| REQ-10562 | CÓDIGO | REQ-10558 | PENDIENTE (depende de REQ-10558 y de la pregunta 3 a Hernán, sin respuesta al 30-11-2026) |
| REQ-10565 | CÓDIGO | REQ-3483 | BLOQUEADO (es el «PR 4a» de la ola 8: `MakeBooking` tras el aviso «held» del webhook de REQ-3482, con `GetBookingDetails` ante respuesta dudosa y captura o liberación según G3 = A. Falta el esquema exacto del swagger, ve |
| REQ-10566 | CÓDIGO | REQ-10565 | REEMPLAZADO en parte por la ola 8: `/api/tangol/compra` existe (REQ-10962, REQ-10964) y con la retención apagada contesta `error=disabled` sin llamar a Tangol; `/api/tangol/opciones` no hace falta (la página pide las tar |
| REQ-10570 | VALIDACIÓN | REQ-10565 | PENDIENTE (depende de REQ-10565; la compra con tarjeta de prueba de Stripe y el humo con la retención encendida en preview son REQ-10766, antes del encendido que firma el PO) |
| REQ-10572 | CÓDIGO | REQ-10565, REQ-10571 | PENDIENTE (depende de REQ-10565 y de la pregunta 11 a Hernán; los cortes quedaron el día 15 y el último del mes, cláusula 3.4 de la v4.1 enviada el 25-11-2026; cifras solo en el almacenamiento privado) |
| REQ-10990 | CÓDIGO | REQ-10956, REQ-10979 | EN CURSO (incidente abierto; corrección en REQ-10979; 4-12 05:04 UTC tercera evidencia, la primera en producción: 5 × 503 `exceededMemory` en `/tours` tras publicar #870, run 47269372826; 06:16 UTC cuarta: el humo de pro |

## Pieza sin construir o en borrador (60)

| Folio | Tipo | Depende de | Estado |
|---|---|---|---|
| REQ-077 | (tabla vieja) | — | EN CURSO (revisión 17-11-2026): 14 pruebas verdes (`retry`, `guarded-sync`, `api`, `guard-plan`), incluida la regla del error 63; falta conectar `canCheckPaymentStatus` a un cron de estado de pago, que hoy no existe (tou |
| REQ-472 | (tabla vieja) | — | EN CURSO (revisión 17-11-2026, constructora): la verificación (conteo, repetidos, alias firmados, `permitir_repetidos`) y la restauración están en código con pruebas verdes (`src/geo/lib/escritura.test.ts` 26/26, `src/op |
| REQ-427 | (tabla vieja) | — | PENDIENTE (gate G-T2) · Qué falta (inventario frente 5, 22-11-2026, 4.º lote): G-T2 firmado A (México como bloque propio) y `GATE_GT2_MEXICO = "A"` en `src/taxonomy/lib/gates.ts`, pero ningún código de `/destinos` lo lee |
| REQ-431 | (tabla vieja) | — | PENDIENTE · Qué falta (inventario frente 5, 20-11-2026): sin construir: `splitDestination` (`src/catalog/lib/query.ts:111`) filtra ciudad y país, no continente ni tipo; falta extenderlo con `continentOf` (`src/home/lib/c |
| REQ-620 | (tabla vieja) | — | BLOQUEADO: depende de REQ-625 (va después); sin cambio (17-11-2026 (constructora, REQ-10742)) |
| REQ-1075 | (tabla vieja) | — | CUMPLIDO en código. Pendiente: la primera corrida real del workflow `redes-diario.yml` lanzado por `blog-diario.yml`, que depende de REQ-3494 (preview de los agentes diarios) (17-11-2026 (constructora, REQ-10742)) |
| REQ-1537 | (tabla vieja) | — | PENDIENTE · Qué falta (inventario frente 5, 20-11-2026): tarea del PO: registrar travelpuzzle.com.mx como única fuente de tráfico y mandar la captura; depende del paso 1 (REQ-1638) |
| REQ-1538 | (tabla vieja) | — | PENDIENTE · Qué falta (inventario frente 5, 20-11-2026): tarea del PO: unirse a los 10 programas y mandar la lista del panel; depende del paso 2 (REQ-1537) |
| REQ-1539 | (tabla vieja) | — | PENDIENTE · Qué falta (inventario frente 5, 20-11-2026): validación del PO: revisar que no haya conversión automática ni extensión encendida y dar su OK literal; depende del paso 3 (REQ-1538) |
| REQ-1642 | (tabla vieja) | — | PENDIENTE · Qué falta (inventario frente 5, 20-11-2026, 2.º lote): tarea del PO: darse de alta como publisher en Awin y pedir el programa de Assist Card (solo liga); pegar el correo de aprobación. Sin código. |
| REQ-1643 | (tabla vieja) | — | PENDIENTE · Qué falta (inventario frente 5, 20-11-2026, 2.º lote): tarea del PO: alta en Expedia TAAP con RFC y razón social; pegar el correo de aprobación. Sin código. |
| REQ-1644 | (tabla vieja) | — | PENDIENTE · Qué falta (inventario frente 5, 20-11-2026, 2.º lote): tarea del PO: mandar el primer correo (borrador de Mila) con copia a comercial@; antes, cerrar REQ-1657 (reenvío a Mila; PR #575 abierto). |
| REQ-1565 | (tabla vieja) | — | EN CURSO (código y 4 tests verdes; el aviso en el resumen depende de la mejora 4) |
| REQ-1664 | (tabla vieja) | — | EN CURSO (corrida del 12 nov 2026 12:40: main mezclado sin conflictos; `vitest -t "REQ-"` 408 archivos y 2718 tests verdes; REQ-1668 hecho; REQ-1663 sigue sin plan firmado) |
| REQ-1395 | TAREA-PO | — | PENDIENTE (borrador nuevo sin enviar r6097433612910371205 a sales4@jordanexperience.com, 12 nov 2026 15:25 UTC; sin respuesta nueva de Jordan; Corrida 12 nov 2026 18:54 UTC) |
| REQ-1396 | TAREA-PO | — | PENDIENTE (borrador vigente sin enviar r4094618039243592710 a angela@multitraveltours.org, 12 nov 2026 15:25 UTC; Corrida 12 nov 2026 18:54 UTC) |
| REQ-1397 | CÓDIGO | — | EN CURSO (última corrida: Corrida 13 nov 2026 13:16 UTC: Gmail no conectó en la sesión, no se revisaron correos; producción y rama de portada revisadas. Corrida 13 nov 2026 06:54 UTC: sin correos nuevos de proveedores de |
| REQ-1407 | VALIDACIÓN | — | PENDIENTE (borrador sin enviar r9009198869260567051 a angela@mondialtrails.com, 12 nov 2026 15:25 UTC; Corrida 12 nov 2026 18:54 UTC) |
| REQ-1583 | DATOS | — | EN CURSO (12 nov 2026: cuerpos corregidos en docs/proveedores/borradores-presentacion-2026-11-12.md; falta el asunto real de cada hilo, que necesita Gmail) |
| REQ-1560 | (tabla vieja) | — | NO CUMPLIDO (22-11, REQ-10861: la ficha única no lo corrige sola; mediana móvil en contenedor 5.04 → 4.26 s, ver `docs/rendimiento-ficha-unica-2026-11-22.md`. prod 12-11 tras caché del Worker, mediana 3 corridas móvil: / |
| REQ-1562 | (tabla vieja) | — | NO CUMPLIDO (23-11, REQ-10865: zod fuera del navegador baja el TBT móvil en producción, ficha 1,137 → 783 ms y /tours 680 → 401 ms, mediana de 3 desde el contenedor; aún arriba de 200) (antes: 22-11, REQ-10861: ficha úni |
| REQ-1563 | (tabla vieja) | — | NO CUMPLIDO (prod 12-11: móvil CUMPLE 1.46 / 1.03 / 0.83 MB; escritorio / 1.52 MB y /tours 3.05 MB no) |
| REQ-3494 | CÓDIGO | — | SIN VERIFICAR: cambia `.github/workflows/guias-ciudad.yml` y `blog-diario.yml` sin ninguna prueba que cite el folio (punto 2 del protocolo); sin construir la prueba `it('REQ-3494')` sobre `workflows-build.test.ts`; revis |
| REQ-1603 | CÓDIGO | — | PENDIENTE · Qué falta (inventario frente 5, 20-11-2026, 2.º lote): sin pieza en el código (el REQ-1603 de `src/ops/lib/folios.test.ts` es dato de prueba); falta construir el ajuste del workflow para PRs `blog/diario-*` y |
| REQ-3383 | CÓDIGO | — | EN CURSO (12 nov 2026: zoefel-mila REQ-032, PR #204 borrador, tras RESUMEN_ON apagada) · Registrada en main el 26-11-2026 (auditoría Fable 02:38): el folio se cita en código de zoefel-mila y su fila vivía solo en la rama |
| REQ-3407 | CÓDIGO | — | EN CURSO (14 nov 2026: zoefel-mila REQ-038 pieza pura y REQ-041 conexión, PR #209 borrador: reacción ✅ y «por validar», nunca pagado, tras JOURNEY_ON apagada; 7 tests REQ-041 verdes; falta que el sitio reciba el registro |
| REQ-3408 | CÓDIGO | — | EN CURSO (13 nov 2026: zoefel-mila REQ-034, PR #206 borrador sobre #205: pieza pura con botón nativo de ubicación y ruta de Google Maps al punto de encuentro, sin teléfonos de operador ni guía; 7 tests verdes en zoefel-m |
| REQ-3409 | CÓDIGO | — | EN CURSO (13 nov 2026: zoefel-mila REQ-033, PR #205 borrador: pieza pura con .ics de día completo y liga de Google Calendar, sin teléfonos de operador ni guía, 7 tests verdes; falta elegir el formato de entrega, WhatsApp |
| REQ-3410 | CÓDIGO | — | EN CURSO (14 nov 2026: zoefel-mila REQ-039 pieza pura y REQ-041 conexión, PR #209 borrador: reseña solo con 4 o 5, en su burbuja y sin premios, tras JOURNEY_ON apagada; falta la liga de Google del negocio (links.resena)  |
| REQ-3507 | VALIDACIÓN | — | EN CURSO (configuración y prueba en verde; humo con datos de Tangol y capturas NO CUMPLIDO: aún no hay tours de Tangol) |
| REQ-10685 | TAREA-PO | — | PENDIENTE (borrador sin armar) |
| REQ-10698 | DEFINICIÓN | — | CUMPLIDO (definición, respuesta literal citada); código PENDIENTE |
| REQ-10715 | TAREA | — | EN CURSO (borrador vigente creado el 15-11-2026; sin enviar) |
| REQ-10719 | TAREA | — | EN CURSO (Word entregado y adjunto al borrador vigente; sin enviar) |
| REQ-10720 | TAREA | — | EN CURSO (borrador actualizado; sin enviar) |
| REQ-10721 | TAREA | — | EN CURSO (pedido en el borrador vigente; sin enviar) |
| REQ-10723 | TAREA | — | EN CURSO (borrador y acuerdo listos; sin enviar; carga en cola) |
| REQ-10790 | CÓDIGO | — | PENDIENTE · Qué falta (inventario frente 5, 21-11-2026, 3.er lote): sin código: el inciso (d) va dentro de §C; se cumple con el mismo PR de REQ-10789 (misma pregunta del PO). |
| REQ-10793 | CÓDIGO | — | PENDIENTE · Qué falta (inventario frente 5, 21-11-2026, 3.er lote): sin código (ningún archivo cita el folio): falta la casilla §E no premarcada bajo «Régimen alimenticio o necesidades especiales» en el formulario de res |
| REQ-10802 | CÓDIGO | — | PENDIENTE · Qué falta (inventario frente 5, 21-11-2026, 3.er lote): sin código: no existen todavía las versiones traducidas de T&C, Privacidad ni Cookies (hoy /en/terminos, /en/privacidad y /en/cookies responden 302); de |
| REQ-10805 | CÓDIGO | — | PENDIENTE · Qué falta (inventario frente 5, 21-11-2026, 3.er lote): sin código: /terminos en producción no tiene «Programa Puzzle Rewards» (0 coincidencias); falta dato del PO: mecánica de acumulación, equivalencia de ca |
| REQ-10812 | BANDERA | — | EN CURSO (19-11-2026: PR preparado en la rama `feat/req-10812-borradores-auto`, sin fusionar; envíos manuales registrados: por confirmar en /admin/borradores) · **REEMPLAZADO por REQ-10985** (firma 8 del PO, 1-12-2026 ~2 |
| REQ-10899 | CÓDIGO | — | PENDIENTE · Qué falta (inventario frente 5, 27-11-2026, 7.º lote; 0 pruebas con el folio en el nombre salvo donde se dice): falta construir: la frase «No te cobramos nada hasta confirmar» solo existe en el formulario de  |
| REQ-10900 | CÓDIGO | — | PENDIENTE · Qué falta (inventario frente 5, 27-11-2026, 7.º lote; 0 pruebas con el folio en el nombre salvo donde se dice): falta construir: el bloque 9 sale solo si `itinerary` tiene días (`src/ficha/lib/blocks.ts:48`)  |
| REQ-10901 | CÓDIGO | — | PENDIENTE · Qué falta (inventario frente 5, 27-11-2026, 7.º lote; 0 pruebas con el folio en el nombre salvo donde se dice): falta construir: `endPoint` existe en el esquema de viajes (`src/trips/schemas/trip.ts`) y la pl |
| REQ-10907 | CÓDIGO | — | PENDIENTE · Qué falta (inventario frente 5, 27-11-2026, 7.º lote; 0 pruebas con el folio en el nombre salvo donde se dice): falta construir: `visaInfo` solo lo leen la plantilla vieja (`src/components/trips/TripDetailVie |
| REQ-10908 | CÓDIGO | — | PENDIENTE · Qué falta (inventario frente 5, 27-11-2026, 7.º lote; 0 pruebas con el folio en el nombre salvo donde se dice): falta construir: el adaptador de viajes ya recibe `hotelPickup` (`src/ficha/adapters/trip.ts:25` |
| REQ-10913 | CÓDIGO | — | PENDIENTE · Qué falta (inventario frente 5, 27-11-2026, 7.º lote; 0 pruebas con el folio en el nombre salvo donde se dice): falta construir: `src/ficha/lib/addons.ts` no tiene `required`, `condition` ni `quote` (solo `ki |
| REQ-10916 | CÓDIGO | — | PENDIENTE · Qué falta (inventario frente 5, 27-11-2026, 7.º lote; 0 pruebas con el folio en el nombre salvo donde se dice): falta construir: el modelo de la ficha no tiene tamaño de grupo, triple ni pasajero solo; edades |
| REQ-10917 | CÓDIGO | — | PENDIENTE · Qué falta (inventario frente 5, 27-11-2026, 7.º lote; 0 pruebas con el folio en el nombre salvo donde se dice): falta construir: `payOnSite` no existe en ningún archivo de `src` (ni esquema, ni import, ni fic |
| REQ-10927 | CÓDIGO | — | PENDIENTE · Qué falta (inventario frente 5, 1-12-2026, 8.º lote): falta construir: `GaleriaBlock.tsx` (REQ-10896, CUMPLIDO en código) no tiene visor; falta el visor con flechas, «n de N» y teclado (flechas y Escape) para |
| REQ-10929 | CÓDIGO | — | PENDIENTE · Qué falta (inventario frente 5, 27-11-2026, 7.º lote; 0 pruebas con el folio en el nombre salvo donde se dice): falta construir: no hay índice de bloques en `src/components/ficha` ni bandera para él. Falta la |
| REQ-10930 | CÓDIGO | — | PENDIENTE · Qué falta (inventario frente 5, 27-11-2026, 7.º lote; 0 pruebas con el folio en el nombre salvo donde se dice): falta construir: no hay botón «Compartir» ni «Guardar» en la ficha única (`src/components/ficha` |
| REQ-10931 | CÓDIGO | — | PENDIENTE · Qué falta (inventario frente 5, 27-11-2026, 7.º lote; 0 pruebas con el folio en el nombre salvo donde se dice): falta construir en la plantilla vieja: el mapa del bloque 11 (`FichaMeetingMap.tsx`, REQ-10829)  |
| REQ-10933 | CÓDIGO | — | PENDIENTE · Qué falta (inventario frente 5, 27-11-2026, 7.º lote; 0 pruebas con el folio en el nombre salvo donde se dice): falta construir: no hay prueba Playwright de área de toque de 44 px ni de foco visible para la f |
| REQ-10937 | CÓDIGO | — | PENDIENTE (BLOQUEADO: reseñas propias) · Qué falta (inventario frente 5, 27-11-2026, 7.º lote; 0 pruebas con el folio en el nombre salvo donde se dice): bloqueado por dato: no hay reseñas propias moderadas en la ficha (e |
| REQ-10938 | CÓDIGO | — | PENDIENTE · Qué falta (inventario frente 5, 27-11-2026, 7.º lote; 0 pruebas con el folio en el nombre salvo donde se dice): falta construir: el dato de cupo solo existe en la API de FREETOUR (`src/lib/api/freetour-client |
| REQ-10940 | CÓDIGO | — | PENDIENTE · Qué falta (inventario frente 5, 27-11-2026, 7.º lote; 0 pruebas con el folio en el nombre salvo donde se dice): falta construir en la ficha única: «Guía en español» existe en las garantías de viajes (`src/tri |
| REQ-10564 | CÓDIGO | — | PENDIENTE (depende de REQ-10565; el texto del voucher sigue a G4 = A y a la cláusula 1.3 de la v4.1) |
| REQ-11064 | TAREA-PO | — | PENDIENTE (borrador presentado al PO el 4-12-2026) |

## Sin iniciar (el estado no dice qué falta) (53)

| Folio | Tipo | Depende de | Estado |
|---|---|---|---|
| REQ-424 | (tabla vieja) | — | PENDIENTE · Qué falta (inventario frente 5, 20-11-2026): código ya en main tras `TAXONOMY_CIRCUIT_EXTRA_ENABLED="false"` (`circuit-facts.ts`; `vitest -t "REQ-424"` 8 verdes hoy); falta el dato de confort, tipo de guía, p |
| REQ-430 | (tabla vieja) | — | PENDIENTE · Qué falta (inventario frente 5, 20-11-2026): cubierto por REQ-1629 (sinónimos encendidos en producción, `src/search/flag-synonyms.test.ts`; `vitest -t "REQ-430"` 3 verdes hoy); falta pasarlo a REEMPLAZADO por |
| REQ-621 | (tabla vieja) | — | PENDIENTE · Qué falta (inventario frente 5, 20-11-2026): nada técnico: `NOSOTROS_ENABLED` ya está en "true" en main y /nosotros en `tests/smoke/pages.json` (REQ-1309 CUMPLIDO, #283); falta pasarlo a REEMPLAZADO por REQ-1 |
| REQ-1535 | (tabla vieja) | — | PENDIENTE · Qué falta (inventario frente 5, 20-11-2026): tarea del PO: registrarse en Civitatis Agencias/Pro en modo PVP y pegar el correo de alta como evidencia |
| REQ-1638 | (tabla vieja) | — | PENDIENTE · Qué falta (inventario frente 5, 20-11-2026): tarea del PO: en el panel de Travelpayouts elegir México y PayPal como cobro y mandar la captura |
| REQ-1640 | (tabla vieja) | — | PENDIENTE · Qué falta (inventario frente 5, 20-11-2026): tarea del PO: crear la cuenta de partner en Viator Basic y pegar el correo de alta |
| REQ-1641 | (tabla vieja) | — | PENDIENTE · Qué falta (inventario frente 5, 20-11-2026): tarea del PO: crear la cuenta en el programa de partners de GetYourGuide y pegar el correo de alta |
| REQ-1651 | (tabla vieja) | — | PENDIENTE · Qué falta (inventario frente 5, 20-11-2026, 2.º lote): Big Bus: módulo `src/octo/` ya en main tras `BIGBUS_OCTO_ENABLED="false"`, falta la llave real de OCTO (REQ-10576); Tiqets: nada en el código (`grep -ri  |
| REQ-1371 | CÓDIGO | — | PENDIENTE · Qué falta (inventario frente 5, 20-11-2026, 2.º lote): `src/companions/registry.json` validado con zod ya en main (`src/companions/lib/registry.ts`, REQ-121, `registry.test.ts`) y sin llaves en el archivo; fa |
| REQ-3338 | CÓDIGO | — | PENDIENTE · Qué falta (inventario frente 5, 20-11-2026, 2.º lote): se construye como REQ-3449, 3450 y 3451 (EN CURSO, `src/blog/lib/i18n.ts`, `schema.ts`); se cierra cuando las tres estén CUMPLIDO. · Qué falta (inventari |
| REQ-10642 | CÓDIGO | — | PENDIENTE · Qué falta (inventario frente 5, 20-11-2026, 2.º lote): espera olas 8 y 13; la línea «Opera en destino» para el correo ya existe (`readEmail().operatorLine`, REQ-10826). |
| REQ-11003 | CÓDIGO | — | PENDIENTE (Fase 2 aprobada: «Autopilot + OK visual», PO, 4-12-2026 ~14:00 CDMX, revisión punto por punto con opción múltiple (frente #888)); ver REQ-11062 (página editorial propia) |
| REQ-11005 | CÓDIGO | — | PENDIENTE (Fase 2 aprobada: «Autopilot + OK visual», PO, 4-12-2026 ~14:00 CDMX, revisión punto por punto con opción múltiple (frente #888)); panel (Rate Limiting y Turnstile): lo hace el agente con Chrome del PO |
| REQ-11007 | CÓDIGO | — | PENDIENTE (Fase 2 aprobada: «Autopilot + OK visual», PO, 4-12-2026 ~14:00 CDMX, revisión punto por punto con opción múltiple (frente #888)) |
| REQ-11009 | CÓDIGO | — | PENDIENTE (Fase 2 aprobada: «Autopilot + OK visual», PO, 4-12-2026 ~14:00 CDMX, revisión punto por punto con opción múltiple (frente #888)) |
| REQ-11012 | CÓDIGO | — | PENDIENTE (Fase 2 aprobada: «Autopilot + OK visual», PO, 4-12-2026 ~14:00 CDMX, revisión punto por punto con opción múltiple (frente #888)) |
| REQ-11013 | CÓDIGO | — | PENDIENTE (Fase 2 aprobada: «Autopilot + OK visual», PO, 4-12-2026 ~14:00 CDMX, revisión punto por punto con opción múltiple (frente #888)) |
| REQ-11014 | CÓDIGO | — | PENDIENTE (Fase 2 aprobada: «Autopilot + OK visual», PO, 4-12-2026 ~14:00 CDMX, revisión punto por punto con opción múltiple (frente #888)) |
| REQ-11016 | CÓDIGO | — | PENDIENTE (Fase 2 aprobada: «Autopilot + OK visual», PO, 4-12-2026 ~14:00 CDMX, revisión punto por punto con opción múltiple (frente #888)) |
| REQ-11017 | CÓDIGO | — | PENDIENTE (Fase 2 aprobada: «Autopilot + OK visual», PO, 4-12-2026 ~14:00 CDMX, revisión punto por punto con opción múltiple (frente #888)) |
| REQ-11020 | CÓDIGO | — | PENDIENTE (Fase 2 aprobada: «Autopilot + OK visual», PO, 4-12-2026 ~14:00 CDMX, revisión punto por punto con opción múltiple (frente #888)) |
| REQ-11022 | CÓDIGO | — | PENDIENTE (Fase 2 aprobada: «Autopilot + OK visual», PO, 4-12-2026 ~14:00 CDMX, revisión punto por punto con opción múltiple (frente #888)) |
| REQ-11025 | CÓDIGO | — | PENDIENTE (Fase 2 aprobada: «Autopilot + OK visual», PO, 4-12-2026 ~14:00 CDMX, revisión punto por punto con opción múltiple (frente #888)) |
| REQ-11026 | CÓDIGO | — | PENDIENTE (Fase 2 aprobada: «Autopilot + OK visual», PO, 4-12-2026 ~14:00 CDMX, revisión punto por punto con opción múltiple (frente #888)) |
| REQ-11027 | CÓDIGO | — | PENDIENTE (Fase 2 aprobada: «Autopilot + OK visual», PO, 4-12-2026 ~14:00 CDMX, revisión punto por punto con opción múltiple (frente #888)) |
| REQ-11028 | CÓDIGO | — | PENDIENTE (Fase 2 aprobada: «Autopilot + OK visual», PO, 4-12-2026 ~14:00 CDMX, revisión punto por punto con opción múltiple (frente #888)) |
| REQ-11029 | CÓDIGO | — | PENDIENTE (Fase 2 aprobada: «Autopilot + OK visual», PO, 4-12-2026 ~14:00 CDMX, revisión punto por punto con opción múltiple (frente #888)) |
| REQ-11030 | CÓDIGO | — | PENDIENTE (Fase 2 aprobada: «Autopilot + OK visual», PO, 4-12-2026 ~14:00 CDMX, revisión punto por punto con opción múltiple (frente #888)) |
| REQ-11031 | CÓDIGO | — | PENDIENTE (Fase 2 aprobada: «Autopilot + OK visual», PO, 4-12-2026 ~14:00 CDMX, revisión punto por punto con opción múltiple (frente #888)) |
| REQ-11032 | CÓDIGO | — | PENDIENTE (Fase 2 aprobada: «Autopilot + OK visual», PO, 4-12-2026 ~14:00 CDMX, revisión punto por punto con opción múltiple (frente #888)) |
| REQ-11033 | CÓDIGO | — | PENDIENTE (Fase 2 aprobada: «Autopilot + OK visual», PO, 4-12-2026 ~14:00 CDMX, revisión punto por punto con opción múltiple (frente #888)) |
| REQ-11034 | CÓDIGO | — | PENDIENTE (Fase 2 aprobada: «Autopilot + OK visual», PO, 4-12-2026 ~14:00 CDMX, revisión punto por punto con opción múltiple (frente #888)); canónica firmada: /destinos/… (REQ-1349) |
| REQ-11035 | CÓDIGO | — | PENDIENTE (Fase 2 aprobada: «Autopilot + OK visual», PO, 4-12-2026 ~14:00 CDMX, revisión punto por punto con opción múltiple (frente #888)) |
| REQ-11037 | CÓDIGO | — | PENDIENTE (Fase 2 aprobada: «Autopilot + OK visual», PO, 4-12-2026 ~14:00 CDMX, revisión punto por punto con opción múltiple (frente #888)) |
| REQ-11040 | CÓDIGO | — | PENDIENTE (Fase 2 aprobada: «Autopilot + OK visual», PO, 4-12-2026 ~14:00 CDMX, revisión punto por punto con opción múltiple (frente #888)) |
| REQ-11041 | CÓDIGO | — | PENDIENTE (Fase 2 aprobada: «Autopilot + OK visual», PO, 4-12-2026 ~14:00 CDMX, revisión punto por punto con opción múltiple (frente #888)) |
| REQ-11042 | CÓDIGO | — | PENDIENTE (Fase 2 aprobada: «Autopilot + OK visual», PO, 4-12-2026 ~14:00 CDMX, revisión punto por punto con opción múltiple (frente #888)) |
| REQ-11043 | CÓDIGO | — | PENDIENTE (Fase 2 aprobada: «Autopilot + OK visual», PO, 4-12-2026 ~14:00 CDMX, revisión punto por punto con opción múltiple (frente #888)) |
| REQ-11044 | CÓDIGO | — | PENDIENTE (Fase 2 aprobada: «Autopilot + OK visual», PO, 4-12-2026 ~14:00 CDMX, revisión punto por punto con opción múltiple (frente #888)) |
| REQ-11046 | CÓDIGO | — | PENDIENTE (Fase 2 aprobada: «Autopilot + OK visual», PO, 4-12-2026 ~14:00 CDMX, revisión punto por punto con opción múltiple (frente #888)) |
| REQ-11047 | CÓDIGO | — | PENDIENTE (Fase 2 aprobada: «Autopilot + OK visual», PO, 4-12-2026 ~14:00 CDMX, revisión punto por punto con opción múltiple (frente #888)); va con el plan de KV de REQ-11002 |
| REQ-11048 | CÓDIGO | — | PENDIENTE (Fase 2 aprobada: «Autopilot + OK visual», PO, 4-12-2026 ~14:00 CDMX, revisión punto por punto con opción múltiple (frente #888)) |
| REQ-11049 | CÓDIGO | — | PENDIENTE (Fase 2 aprobada: «Autopilot + OK visual», PO, 4-12-2026 ~14:00 CDMX, revisión punto por punto con opción múltiple (frente #888)) |
| REQ-11050 | CÓDIGO | — | PENDIENTE (Fase 2 aprobada: «Autopilot + OK visual», PO, 4-12-2026 ~14:00 CDMX, revisión punto por punto con opción múltiple (frente #888)) |
| REQ-11051 | CÓDIGO | — | PENDIENTE (Fase 2 aprobada: «Autopilot + OK visual», PO, 4-12-2026 ~14:00 CDMX, revisión punto por punto con opción múltiple (frente #888)) |
| REQ-11052 | CÓDIGO | — | PENDIENTE (Fase 2 aprobada: «Autopilot + OK visual», PO, 4-12-2026 ~14:00 CDMX, revisión punto por punto con opción múltiple (frente #888)) |
| REQ-11053 | CÓDIGO | — | PENDIENTE (Fase 2 aprobada: «Autopilot + OK visual», PO, 4-12-2026 ~14:00 CDMX, revisión punto por punto con opción múltiple (frente #888)) |
| REQ-11054 | CÓDIGO | — | PENDIENTE (Fase 2 aprobada: «Autopilot + OK visual», PO, 4-12-2026 ~14:00 CDMX, revisión punto por punto con opción múltiple (frente #888)) |
| REQ-11055 | CÓDIGO | — | PENDIENTE (Fase 2 aprobada: «Autopilot + OK visual», PO, 4-12-2026 ~14:00 CDMX, revisión punto por punto con opción múltiple (frente #888)) |
| REQ-11056 | CÓDIGO | — | PENDIENTE (Fase 2 aprobada: «Autopilot + OK visual», PO, 4-12-2026 ~14:00 CDMX, revisión punto por punto con opción múltiple (frente #888)) |
| REQ-11057 | CÓDIGO | — | PENDIENTE (Fase 2 aprobada: «Autopilot + OK visual», PO, 4-12-2026 ~14:00 CDMX, revisión punto por punto con opción múltiple (frente #888)) |
| REQ-11058 | CÓDIGO | — | PENDIENTE (Fase 2 aprobada: «Autopilot + OK visual», PO, 4-12-2026 ~14:00 CDMX, revisión punto por punto con opción múltiple (frente #888)); subida a cPanel y reinicio: el agente con Chrome del PO, con reserva de prueba  |
| REQ-11059 | CÓDIGO | — | PENDIENTE (Fase 2 aprobada: «Autopilot + OK visual», PO, 4-12-2026 ~14:00 CDMX, revisión punto por punto con opción múltiple (frente #888)) |

## Falta publicar (PR, humo o merge) (49)

| Folio | Tipo | Depende de | Estado |
|---|---|---|---|
| REQ-006 | (tabla vieja) | — | CUMPLIDO en código (4 pruebas verdes, `cross-sell-copy.test.ts`, `match.test.ts`; `TRANSPORT_ENABLED="true"`). Pendiente: humo visual 390/1366 de la ventana en producción, sin evidencia en el repo; se registra cuando una |
| REQ-007 | (tabla vieja) | — | CUMPLIDO en código (3 pruebas verdes, `cross-sell.test.ts`, `match.test.ts`; franja en `TripDetailView.tsx:189`). Pendiente: humo visual 390/1366 de la franja en producción, sin evidencia en el repo (17-11-2026 (construc |
| REQ-093 | (tabla vieja) | — | PENDIENTE → **REEMPLAZADO** por REQ-400 (menú con «Experiencias»; la etiqueta la implementa REQ-174, PR #141) (6-11-2026, plan de taxonomía; el código actual sigue vigente hasta que el nuevo esté CUMPLIDO) · Qué falta (i |
| REQ-158 | (tabla vieja) | — | EN CURSO (PR #127) · Qué falta (inventario frente 5, 1-12-2026, 8.º lote): nada técnico: #127 se fusionó el 6-11-2026 y `TRANSPORT_ENABLED` está en "true" en `wrangler.jsonc`; el estado «PR #127» está desfasado; falta qu |
| REQ-221 | (tabla vieja) | — | CUMPLIDO (unitarias); verificación en logs de producción PENDIENTE tras el merge · Qué falta (inventario frente 5, 2-12-2026, 10.º lote; pruebas con el folio en el nombre corridas hoy en la sesión, 168/168 verdes en 23 a |
| REQ-613 | (tabla vieja) | — | BLOQUEADO (aviso de privacidad sin aprobar ni publicar) |
| REQ-616 | (tabla vieja) | — | EN CURSO (encendida en su PR; CUMPLIDO tras el humo en producción) |
| REQ-618 | (tabla vieja) | — | EN CURSO (encendida en su PR; CUMPLIDO tras el humo en producción) |
| REQ-619 | (tabla vieja) | — | PENDIENTE · Qué falta (inventario frente 5, 20-11-2026): nada técnico: `TAXONOMY_CIRCUITS_ENABLED` ya está en "true" en main (encendido con #355 y humo de producción verde, ver REQ-1303); falta pasarlo a REEMPLAZADO por  |
| REQ-622 | (tabla vieja) | — | PENDIENTE · Qué falta (inventario frente 5, 20-11-2026): nada técnico: `CONTACTO_ENABLED` ya está en "true" en main y /contacto en el humo (REQ-1308 CUMPLIDO, #283); falta pasarlo a REEMPLAZADO por REQ-1308 |
| REQ-623 | (tabla vieja) | — | PENDIENTE · Qué falta (inventario frente 5, 20-11-2026): nada técnico: `EXPERTOS_ENABLED` ya está en "true" en main y /asesores en el humo (REQ-1308 y REQ-3382, #431); falta pasarlo a REEMPLAZADO por REQ-3382 |
| REQ-774 | (tabla vieja) | — | EN CURSO (src/ingest/lib/flags.test.ts; falta publicar y revisar el primer sync) · Qué falta (inventario frente 5, 2-12-2026, 10.º lote; pruebas con el folio en el nombre corridas hoy en la sesión, 168/168 verdes en 23 a |
| REQ-1247 | (tabla vieja) | — | EN CURSO (test verde; falta la corrida tras el merge) · Qué falta (inventario frente 5, 2-12-2026, 10.º lote; pruebas con el folio en el nombre corridas hoy en la sesión, 168/168 verdes en 23 archivos): código en main (3 |
| REQ-1257 | (tabla vieja) | — | EN CURSO (test verde; falta humo del PR) · Qué falta (inventario frente 5, 2-12-2026, 10.º lote; pruebas con el folio en el nombre corridas hoy en la sesión, 168/168 verdes en 23 archivos): nada técnico: el código y su p |
| REQ-1266 | (tabla vieja) | — | EN CURSO (test verde; falta humo del PR) |
| REQ-1348 | CÓDIGO | — | CUMPLIDO en código (#279 en main; test de contrato y sinónimos verde). Pendiente: humo del deploy no registrado en el repo (17-11-2026 (constructora, REQ-10742)) · Qué falta (inventario frente 5, 1-12-2026, 8.º lote): na |
| REQ-1349 | CÓDIGO | — | EN MAIN (#277, test verde; deploy y humo NO VERIFICADOS) · Qué falta (inventario frente 5, 1-12-2026, 8.º lote): nada técnico: #277 se fusionó el 7-11-2026, `vitest -t "REQ-1349"` da 9 verdes hoy y todos los deploys de m |
| REQ-1359 | CÓDIGO | — | CUMPLIDO en código (deploy 42428767660 verde). Pendiente: medición en frío con humo de producción, sin evidencia en el repo (17-11-2026 (constructora, REQ-10742)) · Qué falta (inventario frente 5, 2-12-2026, 10.º lote; p |
| REQ-1615 | CÓDIGO | — | EN CURSO (tests verdes; falta humo y merge) · Qué falta (inventario frente 5, 2-12-2026, 10.º lote; pruebas con el folio en el nombre corridas hoy en la sesión, 168/168 verdes en 23 archivos): nada técnico: el código y s |
| REQ-1634 | (tabla vieja) | — | PENDIENTE (gate C1: plan y gates propios antes de código; viene de INC-009) · Qué falta (inventario frente 5, 22-11-2026, 4.º lote): REQ-1359 (copia anterior al cambiar la versión de la llave `destinos`) ya está CUMPLIDO |
| REQ-3316 | CÓDIGO | — | EN CURSO (PR abierto; el merge es del PO) · Qué falta (inventario frente 5, 2-12-2026, 10.º lote; pruebas con el folio en el nombre corridas hoy en la sesión, 168/168 verdes en 23 archivos): nada técnico: el código y su  |
| REQ-1623 | DEFINICIÓN | — | EN CURSO (migración escrita y probada, consultas actualizadas, suite verde; falta merge y luego el OK para aplicarla) · Qué falta (inventario frente 5, 2-12-2026, 10.º lote; pruebas con el folio en el nombre corridas hoy |
| REQ-3370 | CÓDIGO | — | EN CURSO · Qué falta (inventario frente 5, 21-11-2026, 3.er lote): código en main (`src/tangol/lib/tour-rows.ts`, #425 y #460 fusionados); `vitest -t "REQ-3370"` 5 verdes hoy; falta solo que la auditoría lo cierre con es |
| REQ-3380 | CÓDIGO | — | EN CURSO (PR abierto; el merge es del PO) · Qué falta (inventario frente 5, 2-12-2026, 10.º lote; pruebas con el folio en el nombre corridas hoy en la sesión, 168/168 verdes en 23 archivos): nada técnico: el código y su  |
| REQ-3381 | CÓDIGO | — | EN CURSO (PR abierto; el merge es del PO) · Qué falta (inventario frente 5, 2-12-2026, 10.º lote; pruebas con el folio en el nombre corridas hoy en la sesión, 168/168 verdes en 23 archivos): nada técnico: el código y su  |
| REQ-3333 | CÓDIGO | — | EN CURSO · Qué falta (inventario frente 5, 21-11-2026, 3.er lote): código en main (`src/destinations/lib/guias-index.ts`, #421 fusionado); `vitest -t "REQ-3333"` 8 verdes hoy; /guias responde 200 en producción; falta sol |
| REQ-3337 | CÓDIGO | — | EN CURSO (ejemplo bilingüe y validador listos; el prompt se cambia con el merge) |
| REQ-3449 | CÓDIGO | — | EN CURSO · Qué falta (inventario frente 5, 21-11-2026, 3.er lote): código en main (`src/blog/lib/i18n.ts`, `schema.ts`; #448 y #464 fusionados); `vitest -t "REQ-3449"` 10 verdes hoy; /en/blog responde 200; falta solo el  |
| REQ-3367 | CÓDIGO | — | CUMPLIDO (21 pruebas verdes en `src/tangol/lib/cities.test.ts`; falta merge, que es del PO) · Qué falta (inventario frente 5, 2-12-2026, 10.º lote; pruebas con el folio en el nombre corridas hoy en la sesión, 168/168 ver |
| REQ-3368 | CÓDIGO | — | CUMPLIDO (pruebas verdes en `src/tangol/lib/cities.test.ts`; falta merge) · Qué falta (inventario frente 5, 2-12-2026, 10.º lote; pruebas con el folio en el nombre corridas hoy en la sesión, 168/168 verdes en 23 archivos |
| REQ-3416 | CÓDIGO | — | SIN VERIFICAR (el código está en main, `src/app/api/cron/bigbus-sync/route.ts`, pero no hay ninguna prueba que cite el folio; incumple el punto 2 del protocolo. Se verifica con la bandera encendida en preview, REQ-3424)  |
| REQ-3423 | CÓDIGO | — | EN CURSO (lógica con test verde en `public-view.test.ts`; falta la revisión visual, REQ-3424) · Qué falta (inventario frente 5, 22-11-2026, 5.º lote): 6 pruebas verdes hoy (`src/octo/lib/public-view.test.ts`); `BigBusBuy |
| REQ-3441 | CÓDIGO | — | EN CURSO · Qué falta (inventario frente 5, 21-11-2026, 3.er lote): código en main (`src/catalog/lib/provider-countries.ts`, #441 fusionado); `vitest -t "REQ-3441"` 28 verdes hoy; falta solo el cierre de la auditoría. |
| REQ-3499 | CÓDIGO | — | EN CURSO (prueba roja sin el arreglo y verde con él; falta merge) · Qué falta (inventario frente 5, 2-12-2026, 10.º lote; pruebas con el folio en el nombre corridas hoy en la sesión, 168/168 verdes en 23 archivos): nada  |
| REQ-3526 | CÓDIGO | — | EN CURSO (tests verdes; PR abierto, falta humo y merge del PO) · Qué falta (inventario frente 5, 2-12-2026, 10.º lote; pruebas con el folio en el nombre corridas hoy en la sesión, 168/168 verdes en 23 archivos): nada téc |
| REQ-10510 | CÓDIGO | — | EN CURSO · Qué falta (inventario frente 5, 21-11-2026, 3.er lote): código en main (`src/tangol/sync.ts`, #537 fusionado); `vitest -t "REQ-10510"` 33 verdes hoy; falta solo el cierre de la auditoría. |
| REQ-10511 | CÓDIGO | — | EN CURSO · Qué falta (inventario frente 5, 21-11-2026, 3.er lote): código en main (`src/tangol/lib/details.ts`, `tour-rows.ts`; #537 y #543 fusionados); `vitest -t "REQ-10511"` 12 verdes hoy; falta solo el cierre de la a |
| REQ-10518 | CÓDIGO | — | EN CURSO (prueba en verde; PR #537) · Qué falta (inventario frente 5, 23-11-2026, 6.º lote; conteos = pruebas con el folio en el nombre en la suite completa de hoy, 4,640 verdes / 0 rojas): PR #537 fusionado el 13-11 (ca |
| REQ-10577 | VALIDACIÓN | — | CUMPLIDO (17-11-2026, constructora: #507 fusionado el 14-11, #548 y #551 fusionados el 17-11 bajo la autorización global REQ-10743; la fila seguía en PENDIENTE por omisión) · Qué falta (inventario frente 5, 1-12-2026, 8. |
| REQ-10647 | CÓDIGO | — | CUMPLIDO (prueba en verde y humo contra producción el 14 nov 2026; falta el merge) · Qué falta (inventario frente 5, 2-12-2026, 10.º lote; pruebas con el folio en el nombre corridas hoy en la sesión, 168/168 verdes en 23 |
| REQ-10651 | CÓDIGO | — | CUMPLIDO en código (pruebas en verde el 14 nov 2026; la casilla Proveedor se corrigió tras INC-022). Pendiente: humo visual de la corrección en producción, sin evidencia en el repo (17-11-2026 (constructora, REQ-10742))  |
| REQ-10655 | CÓDIGO | — | CUMPLIDO en código (8 pruebas en verde, `cancellation.test.ts`; Condiciones verificado en producción). Pendiente: humo visual del resumen junto al título tras INC-023 en producción (17-11-2026 (constructora, REQ-10742))  |
| REQ-10694 | CÓDIGO | — | SIN VERIFICAR (en main no hay prueba que cite el folio; su prueba vive en la rama de #596, `feat/proveedores-conector`). En la rama: CUMPLIDO (15 nov 2026: 12 pruebas en verde, `npx vitest run src/proveedores/lib/conecto |
| REQ-10745 | CÓDIGO | — | CUMPLIDO en código (prueba roja → verde, 2 pruebas `REQ-10745` + 5 de REQ-10741 y `workflows-build.test.ts`). Pendiente: humo en la siguiente corrida real del workflow `geo-coordenadas-ciudad.yml` (17-11-2026 (constructo |
| REQ-10746 | CÓDIGO | — | CUMPLIDO (17-11-2026): `src/ops/lib/migracion-una.test.ts` 5/5, `src/ops/migracion-una-workflow.test.ts` 4/4; corridas reales en producción con la 0033 (run 44016153517) y la 0034 (run 44025171251), ambas con humo verde  |
| REQ-10794 | CÓDIGO | — | PENDIENTE · Qué falta (inventario frente 5, 21-11-2026, 3.er lote): el lector de correo y voucher ya trae `operatorLine` (`src/ficha/lib/readers/email.ts`, REQ-10826, #691 fusionado); falta usarlo en el correo de confirm |
| REQ-10859 | CÓDIGO | — | EN CURSO (22-11-2026, constructora Fable 2:38: `npx vitest run src/ficha/page.test.ts src/ficha/lib/flags.test.ts` 8/8; humo del PR con la plantilla montada en preview). Falta: control `request-form` (formulario), «Otras |
| REQ-10951 | BANDERA | — | PENDIENTE (camino autorizado el 26-11-2026; falta la preview con la bandera encendida y las capturas) |
| REQ-3457 | DEFINICIÓN | — | SIN VERIFICAR (plan sin fusionar; las piezas se verifican en sus folios) |

## Tercero (proveedor u otra empresa) (20)

| Folio | Tipo | Depende de | Estado |
|---|---|---|---|
| REQ-1673 | (tabla vieja) | — | PENDIENTE · Qué falta (inventario frente 5, 20-11-2026, 2.º lote): respuesta del PO (sí/no). Sin código hasta su respuesta. |
| REQ-1648 | (tabla vieja) | — | PENDIENTE · Qué falta (inventario frente 5, 20-11-2026, 2.º lote): respuesta del PO (sí/no). Sin código hasta su respuesta. |
| REQ-1652 | (tabla vieja) | — | PENDIENTE · Qué falta (inventario frente 5, 20-11-2026, 2.º lote): respuesta del PO con el volumen mínimo y el registro del contrato ante PROFECO. Sin código. |
| REQ-1363 | TAREA-PO | — | EN CURSO (pedido por escrito: adrianrodvar@ a Angela Ballén, 11 nov 2026 17:06 UTC, con el acuerdo para revisión. Acuse de Angela, 12 nov 2026 01:17 UTC: «De inmediato comparto el documento con mis jefes y quedo atenta d |
| REQ-1375 | DEFINICIÓN | — | PENDIENTE (preguntado en el correo del 11 nov 2026 17:06 UTC, punto 2; Angela acusó recibo el 12 nov 01:17 UTC y lo pasó a sus jefes; el 12 nov 16:31 UTC propuso reunión virtual el 18 nov 10:00 (Mex) en lugar de responde |
| REQ-1376 | DEFINICIÓN | — | PENDIENTE (preguntado en el correo del 11 nov 2026 17:06 UTC, punto 3; Angela acusó recibo el 12 nov 01:17 UTC y lo pasó a sus jefes; el 12 nov 16:31 UTC propuso reunión virtual el 18 nov 10:00 (Mex) en lugar de responde |
| REQ-1377 | DEFINICIÓN | — | PENDIENTE (preguntado en el correo del 11 nov 2026 17:06 UTC, puntos 4 y 5; Angela acusó recibo el 12 nov 01:17 UTC y lo pasó a sus jefes; el 12 nov 16:31 UTC propuso reunión virtual el 18 nov 10:00 (Mex) en lugar de res |
| REQ-1378 | DATOS | — | PENDIENTE (preguntado en el correo del 11 nov 2026 17:06 UTC, punto 6; Angela acusó recibo el 12 nov 01:17 UTC y lo pasó a sus jefes; el 12 nov 16:31 UTC propuso reunión virtual el 18 nov 10:00 (Mex) en lugar de responde |
| REQ-1398 | TAREA-PO | — | PENDIENTE (vence el 17 nov 2026; Corrida 13 nov 2026 13:16 UTC: faltan 4 días; sin evidencia nueva (Gmail no conectó en esta corrida, no se pudo revisar el hilo). Corrida 13 nov 2026 06:54 UTC: faltan 4 días, sigue sin r |
| REQ-1399 | VALIDACIÓN | — | EN CURSO (enviado: claulet@ a a.alves@ e intlsales@, 11 nov 2026 23:56 UTC, con el texto reescrito: fotos de 20 productos, idioma de 46, cancelación 48/72 h frente a la política del 16 oct y llamada el 17 o 18 nov; adjun |
| REQ-1406 | TAREA-PO | — | PENDIENTE (borrador sin enviar r-1099995071414724985 a roberto@canadianreceptivetours.com, 12 nov 2026 15:25 UTC; sin respuesta de Canadian ni de Kyoto; Corrida 12 nov 2026 18:54 UTC) |
| REQ-10513 | CÓDIGO | — | EN CURSO · Qué falta (inventario frente 5, 22-11-2026, 5.º lote): 11 pruebas verdes hoy (`src/tangol/lib/rates.test.ts`, `tour-rows.test.ts`); falta que Tangol confirme el formato de `OperationDays` (tercero) y el cierre |
| REQ-10728 | DEFINICIÓN | — | APROBADO (definición); construcción EN CURSO (16-11-2026: regla pura `src/taxonomy/lib/incluido-cantidad.ts` con su prueba y lista por proveedor en `docs/taxonomia/etiquetas-incluido-2026-11-16/README.md`; publicadas en  |
| REQ-10789 | CÓDIGO | — | PENDIENTE · Qué falta (inventario frente 5, 21-11-2026, 3.er lote): sin código: /terminos en producción hoy no tiene la sección «Prestadores de servicios» (0 coincidencias); falta el PR que publique §C literal, que esper |
| REQ-10904 | DATOS | — | PENDIENTE (BLOQUEADO: dato del proveedor) |
| REQ-10905 | DATOS | — | PENDIENTE (BLOQUEADO: dato del proveedor) |
| REQ-10945 | DATOS | — | PENDIENTE (decisión firmada el 26 nov 2026; archivo por armar en una sesión con el tarifario a la mano). **27-11-2026:** el PO firmó el margen el 26 nov por el chat (porcentaje anotado solo en `proveedores/fantastica-chi |
| REQ-10558 | CÓDIGO | — | BLOQUEADO (plan firmado; falta el esquema exacto de `MakeBooking`, `CancelBooking` y `GetBookingDetails` del swagger de Tangol: la corrida programada no puede leer `tangolapi.tangol.com` y el extracto del 13-11 vive en e |
| REQ-10561 | CÓDIGO | — | BLOQUEADO en la parte de armar `MakeBooking` y clasificar su respuesta (esquema exacto pendiente, ver REQ-10558). La parte de cotización y viajeros que cuadran con las personas ya está en REQ-10962 (`checkTravellers`) y  |
| REQ-10571 | TAREA-PO | — | EN CURSO (el PO mandó 5 de las 12 preguntas el 16-11-2026 11:00 UTC y Hernán contestó el mismo día 14:49 UTC con `Enumerables.txt`: mismo endpoint con `ModoTest`, confirmación inmediata, `RequestStatus.Status` 0 = SUCCES |

## Tarea a mano del PO (20)

| Folio | Tipo | Depende de | Estado |
|---|---|---|---|
| REQ-1322 | TAREA-PO | — | EN CURSO |
| REQ-1323 | TAREA-PO | — | PENDIENTE |
| REQ-1324 | TAREA-PO | — | PENDIENTE (PO 11-11: faltan «tour de otros proveedores y propios con nuestro Stripe»; pasos en docs/runbook/prueba-cobro-stripe-proveedores.md) |
| REQ-1325 | TAREA-PO | — | PENDIENTE |
| REQ-1326 | TAREA-PO | — | PENDIENTE |
| REQ-1327 | TAREA-PO | — | PENDIENTE |
| REQ-1364 | TAREA-PO | — | EN CURSO (Beibei respondió el 12 nov 2026 04:51 UTC: «Tiene razón, debería ser No.18 de la Página 122»; Gran Lujo: «SÍ, es lo mismo». El acuerdo está «bajo la revisión del Sr. Zhou Fan, director de nuestra empresa, por f |
| REQ-1365 | TAREA-PO | — | EN CURSO (claulet@ a Destino Colombia, 11 nov 2026 23:55 UTC, con el acuerdo para revisión: pide marcar lo que cambió de los T&C de 2023 y la cancelación de hoteles por plan PC-016 a PC-030. Sin respuesta; Corrida 12 nov |
| REQ-1366 | TAREA-PO | — | EN CURSO (claulet@ a Rositsa, 11 nov 2026 23:54 UTC, con el acuerdo ES/EN para revisión: pide cancelación y cambio de fecha por producto y permiso escrito de fotos y logo en la web. Sin respuesta; el ticket #742920 quedó |
| REQ-1369 | TAREA-PO | — | PENDIENTE |
| REQ-1370 | TAREA-PO | — | PENDIENTE |
| REQ-1393 | TAREA-PO | — | PENDIENTE |
| REQ-1394 | TAREA-PO | — | PENDIENTE |
| REQ-1536 | TAREA-PO | — | PENDIENTE |
| REQ-1408 | TAREA-PO | — | PENDIENTE |
| REQ-1409 | TAREA-PO | — | PENDIENTE |
| REQ-1584 | TAREA-PO | — | PENDIENTE |
| REQ-10797 | TAREA-PO | — | PENDIENTE |
| REQ-10800 | TAREA-PO | — | PENDIENTE |
| REQ-10984 | TAREA-PO | — | PENDIENTE (2-12-2026: el pedido no está en «Zoefel IA») |

## Ola posterior del plan (18)

| Folio | Tipo | Depende de | Estado |
|---|---|---|---|
| REQ-075 | (tabla vieja) | — | PENDIENTE (updatedSince solo existe en /events; /tours sigue completo. Ver STATUS.md, Ola 1) |
| REQ-111 | (tabla vieja) | — | EN CURSO (funciones y metas firmadas listas; faltan los valores de producción: dependen del log de corridas de la Ola 1 y de los slugs de la Ola 3) |
| REQ-416 | (tabla vieja) | — | EN CURSO (17-11-2026, constructora: es/en desde el diccionario con 13 pruebas verdes en `tour-card-guia.test.ts`, `page-model.test.ts` y `copy.test.ts`; FALTA: el diccionario en pt, de, fr e it (`src/taxonomy/data/i18n/` |
| REQ-3349 | CÓDIGO | — | EN CURSO (zoefel-mila REQ-030 fusionado en #203 tras `CONSULTA_ON` apagada; falta la firma de encendido de la ola 11) |
| REQ-3350 | CÓDIGO | — | EN CURSO (zoefel-mila REQ-031 fusionado en #203 tras `FOTOS_ON` apagada; falta la firma de encendido de la ola 11) |
| REQ-10641 | CÓDIGO | — | PENDIENTE · Qué falta (inventario frente 5, 20-11-2026, 2.º lote): espera FichaView (ola 7, Opus); falta la prueba automática de accesibilidad en el humo a 390/1366. |
| REQ-11001 | CÓDIGO | — | EN CURSO (ola 1a, PR de `fix/auditoria-ola1-seguridad`, 5-12-2026: tests `src/actions/server-actions-policy.test.ts` 2/2 verdes; suite y `tsc` verdes; falta humo del PR y publicación) |
| REQ-11004 | CÓDIGO | — | EN CURSO (ola 1a, PR de `fix/auditoria-ola1-seguridad`, 5-12-2026: tests `src/ops/lib/security-headers.test.ts` 2/2 verdes (next.config `headers()` + `public/_headers`); suite y `tsc` verdes; falta humo del PR y publicac |
| REQ-11006 | CÓDIGO | — | EN CURSO (ola 1a, PR de `fix/auditoria-ola1-seguridad`, 5-12-2026: tests `src/lib/api/lib/public-proxy.test.ts` 5/5 verdes; suite y `tsc` verdes; falta humo del PR y publicación) |
| REQ-11008 | VALIDACIÓN | — | PENDIENTE (Fase 2 aprobada: «Autopilot + OK visual», PO, 4-12-2026 ~14:00 CDMX, revisión punto por punto con opción múltiple (frente #888)); firmado «Reclasificar + test»: tipo correcto o SIN VERIFICAR y test de caracter |
| REQ-11021 | CÓDIGO | — | EN CURSO (ola 1a, PR de `fix/auditoria-ola1-seguridad`, 5-12-2026: tests `purpose-key.test.ts` 3/3 y `src/reviews/customer.test.ts` (3 de REQ-11021) verdes; LINK_SECRET se genera solo en la publicación; los enlaces de co |
| REQ-11023 | CÓDIGO | — | EN CURSO (ola 1a, PR de `fix/auditoria-ola1-seguridad`, 5-12-2026: permisos en 2 workflows (`src/ops/workflow-permissions.test.ts` rojo sin el cambio, verde con él); `npm update` dirigido sin --force: altas de 7 a 3 (`np |
| REQ-11024 | CÓDIGO | — | EN CURSO (ola 1a, PR de `fix/auditoria-ola1-seguridad`, 5-12-2026: tests `cron-auth.test.ts` 3/3 (9 rutas con comparación de tiempo constante) y `AUTH_URL` fijo; el sanitizador por regex pasó 11 casos de HTML malicioso A |
| REQ-11060 | CÓDIGO | — | PENDIENTE (Fase 2, ola 3) |
| REQ-11061 | CÓDIGO | — | PENDIENTE (Fase 2, ola 6) |
| REQ-11062 | CÓDIGO | — | PENDIENTE (Fase 2, ola 4) |
| REQ-11063 | CÓDIGO | — | PENDIENTE (Fase 2, ola 4) |
| REQ-11075 | CÓDIGO | — | PENDIENTE (Fase 2, ola 1, prioridad por la fecha de FREETOUR) |

## Secreto o variable por cargar (16)

| Folio | Tipo | Depende de | Estado |
|---|---|---|---|
| REQ-300 | (tabla vieja) | — | EN CURSO (revisión visual) · Qué falta (inventario frente 5, 22-11-2026, 4.º lote): pruebas `src/layout/site-header.test.ts` y `src/components/booking/email-ui.test.ts`; falta la revisión visual con capturas 390/1366 de  |
| REQ-426 | (tabla vieja) | — | PENDIENTE · Qué falta (inventario frente 5, 20-11-2026): sin código con el folio: /destinos ya agrupa con los 6 continentes de `src/home/lib/continents.ts`; falta un test de caracterización con el folio (ninguna URL llev |
| REQ-1077 | (tabla vieja) | — | CUMPLIDO (sin probar contra Meta: faltan tokens) |
| REQ-1078 | (tabla vieja) | — | CUMPLIDO (sin probar contra Meta: faltan tokens) |
| REQ-1079 | (tabla vieja) | — | CUMPLIDO (sin probar contra LinkedIn: falta token) |
| REQ-1639 | (tabla vieja) | — | PENDIENTE · Qué falta (inventario frente 5, 20-11-2026): tarea del PO: compartir el marker (no es secreto); luego el agente agrega `TRAVELPAYOUTS_MARKER` en `wrangler.jsonc` (hoy no existe en el repo) |
| REQ-1658 | (tabla vieja) | — | EN CURSO (14 nov 2026: CPANEL_HOST, CPANEL_USER y CPANEL_TOKEN cargados en Cloudflare; token `mila-docs` perdido y revocado, sustituido por `mila-docs-2` que pasó por chat: rotarlo cuando el canal esté estable. Falta la  |
| REQ-3313 | VALIDACIÓN | — | EN CURSO (enviado; sin respuesta; confirmar si el adjunto era intencional y rotar la credencial citada) |
| REQ-3430 | CÓDIGO | — | EN CURSO (12 nov 2026: código y 15 tests REQ-3430 verdes en `src/proveedores/lib/consulta.test.ts`, `src/proveedores/contacto.test.ts` y `proveedores-io.test.ts`; suite 3155 verde, tsc y build verdes; falta aplicar la mi |
| REQ-3330 | TAREA-PO | — | EN CURSO (12-11, 05:53: «ya tego las llaves deprueba»; 06:26: «listo», guardada en GitHub como BIGBUS_OCTO_TEST_KEY y probada en REQ-3438; falta el secreto de Cloudflare para la preview, REQ-3424) |
| REQ-3320 | CÓDIGO | — | PENDIENTE: el token ya existe como secreto de Actions `CLOUDFLARE_PURGE_TOKEN`; sin construir el paso de purga de `deploy-cloudflare.yml` (todo al publicar) y la purga de las URL del viaje al guardar en el gestor; es cód |
| REQ-3487 | CÓDIGO | — | SIN VERIFICAR (el código está en main, `.github/workflows/tipos-tangol.yml` y `src/scripts/tipos-tangol.ts`, pero no hay ninguna prueba que cite el folio; incumple el punto 2 del protocolo. Falta además la corrida) — rev |
| REQ-10731 | BANDERA | — | EN CURSO (16-11-2026 18:02 CDMX: el PO pidió cargar el secreto desde el chat, «hazlo tu», y dio los cinco destinatarios; `AVISO_PO_EMAIL` cargado en los secretos de Actions y `RESEND_API_KEY` ya existía; bandera encendid |
| REQ-10758 | CÓDIGO | — | CUMPLIDO en código (17-11-2026: `src/ops/puente-avisos-workflow.test.ts` 3/3; ops+aviso+proveedores 327 verdes; tsc limpio). Falta: el PO carga `MILA_AVISOS_SECRET` en GitHub → travel-puzzle-web → Settings → Secrets and  |
| REQ-10878 | CÓDIGO | — | CUMPLIDO en código (25-11-2026, constructora Fable: `src/tangol/lib/sync-plan.test.ts` +1, `src/tangol/lib/diario-plan.test.ts` 4, `src/tangol/diario.test.ts` 6, `src/tangol/sync-workflow.test.ts` 4 nuevas + candados de  |
| REQ-11081 | CÓDIGO | — | EN CURSO (tests `src/payments/lib/prueba-cobro.test.ts` 5, `src/payments/prueba-cobro.test.ts` 7, `src/payments/prueba-cobro-route.test.ts` 5, `src/payments/stripe-client.test.ts` +1, rojos antes y verdes después; bander |

## Abogado (15)

| Folio | Tipo | Depende de | Estado |
|---|---|---|---|
| REQ-041 | (tabla vieja) | — | CUMPLIDO (pendiente validación del abogado) |
| REQ-084 | (tabla vieja) | — | EN CURSO (17-11-2026, constructora: código y 9 pruebas verdes en `src/legal/lib/cookies.test.ts` y `marketing-consent.test.ts`; FALTA: la revisión del abogado (REQ-1323) para encender `COOKIES_POLICY_ENABLED` y `MARKETIN |
| REQ-062 | (tabla vieja) | — | EN CURSO (revisión visual) · Qué falta (inventario frente 5, 22-11-2026, 4.º lote): el código y sus pruebas existen (`src/app/error.tsx`, `global-error.tsx`, `tours/error.tsx`, `blog/error.tsx`, `tour-retirado/page.tsx`, |
| REQ-1315 | BANDERA | — | BLOQUEADO (a propósito) · Qué falta (inventario frente 5, 27-11-2026, 7.º lote; 0 pruebas con el folio en el nombre salvo donde se dice): nada que construir: las cinco quedan apagadas a propósito (`wrangler.jsonc:165`, ` |
| REQ-1367 | CÓDIGO | — | PENDIENTE (el correo a Extime del 11 nov 23:56 UTC cita la política del 16 oct: 24, 72 y 96 h y 21 días; el borrador legal sigue sin corregir; Corrida 12 nov 2026 00:54 UTC) |
| REQ-1572 | DEFINICIÓN | — | EN CURSO (ENVIADO: el PO confirmó en el chat el 12 nov 2026 «tambien se envio tangol». Evidencia: adrianrodvar@ a Hernán Garriga, cc agencias2@, 11 nov 2026 23:52 UTC, con el acuerdo con control de cambios y 5 preguntas: |
| REQ-1635 | CÓDIGO | — | EN CURSO (PR abierto; validar con abogado; el merge es del PO) |
| REQ-1636 | CÓDIGO | — | EN CURSO (PR abierto; validar con abogado) |
| REQ-1637 | CÓDIGO | — | EN CURSO (PR abierto; validar con abogado) |
| REQ-3435 | CÓDIGO | — | EN CURSO · Qué falta (inventario frente 5, 21-11-2026, 3.er lote): texto en main (#438 fusionado, `src/legal/lib/legal.test.ts`, 1 verde hoy) y /privacidad en producción dice «identificador de usuario que WhatsApp»; falt |
| REQ-10646 | DEFINICIÓN | — | PENDIENTE (falta la definición del PO y la revisión del abogado) |
| REQ-10837 | CÓDIGO | — | CUMPLIDO en código (20-11-2026, constructora Fable; `src/agente/detalle.test.ts` 6/6, rojo → verde). Pendiente: tours de Tangol por la misma ruta (decisión 40) y `contenido`, `legal`, `cliente` de #468 en sus PR |
| REQ-10889 | CÓDIGO | — | CUMPLIDO en código, apagada (26-11-2026, constructora Fable: `src/ficha/lib/provider-guarantees.test.ts` 7 pruebas rojo → verde, `flags.test.ts` +1; `FICHA_PROVIDER_GUARANTEES_ENABLED` en "false"; hechos con fuente para  |
| REQ-10568 | CÓDIGO | — | EN CURSO (la leyenda ya está construida y probada bajo REQ-10962: «Tus datos se comparten con Tangol Tours, en Uruguay y Argentina, solo para operar tu reserva» con liga a `/privacidad`, 6 idiomas). PENDIENTE sujeto a re |
| REQ-1590 | DEFINICIÓN | — | SIN VERIFICAR (sin prueba; revisar contra `legal/plantilla-acuerdo-intermediacion-2026-11.md`) |

## Carga de datos o migración (14)

| Folio | Tipo | Depende de | Estado |
|---|---|---|---|
| REQ-048 | (tabla vieja) | — | EN CURSO (falta migración y encender con OK) |
| REQ-049 | (tabla vieja) | — | EN CURSO (migración 0012 y sync tras DEPARTURES_SYNC_ENABLED) |
| REQ-087 | (tabla vieja) | — | CUMPLIDO en código (8 pruebas verdes, `assign-slugs.test.ts`, `dry-run.test.ts`). Pendiente: medición en D1 (solo lectura) de cuántas ciudades homónimas viven hoy con sufijo; es carga de datos, no código (17-11-2026 (con |
| REQ-110 | (tabla vieja) | — | EN CURSO (vista, agregada y WhatsApp se registran en los logs del Worker; «reservada» está definida y probada, se emite cuando exista la reserva desde el carrito) · Qué falta (inventario frente 5, 22-11-2026, 4.º lote):  |
| REQ-366 | (tabla vieja) | — | CUMPLIDO (migración pendiente de OK) |
| REQ-471 | (tabla vieja) | — | EN CURSO (revisión 17-11-2026, constructora): código y pruebas verdes (`src/ops/geo-escribir-workflow.test.ts` 6/6, `src/geo/lib/escritura.test.ts` 26/26; workflow `.github/workflows/geo-escribir-geonameid.yml`); falta l |
| REQ-418 | (tabla vieja) | — | EN CURSO (17-11-2026, constructora: 2 pruebas verdes en `attributes.test.ts`; FALTA: la bandera `TAXONOMY_ATTRS_EXTRA_ENABLED` no existe en `wrangler.jsonc`, el gate es `DEFAULT_GATES.atributosExtra = false` fijo en `src |
| REQ-1354 | CÓDIGO | — | SIN VERIFICAR: es carga de datos, no código: medir en D1 (solo lectura) los viajes de Inca World contra los 76 importados y explicar la diferencia (1 viaje); ningún test puede cerrarlo (17-11-2026 (constructora, REQ-1074 |
| REQ-1361 | CÓDIGO | — | PENDIENTE (verificado con curl, Corrida 12 nov 2026 12:55 UTC: /tours muestra «8,343 experiencias disponibles» y el inicio trae 8,343 en sus datos; /nosotros trae 8,127. Las dos cifras subieron desde la corrida de 06:54  |
| REQ-1388 | CÓDIGO | — | EN CURSO (datos sin periodos) |
| REQ-1665 | CÓDIGO | — | EN CURSO (11 nov 2026: código y tests verdes en feat/proveedores-mila; falta migración y bandera) |
| REQ-1672 | CÓDIGO | — | EN CURSO (11 nov 2026: código, tests y build verdes en feat/proveedores-mila; falta migración, bandera, REQ-1584 y REQ-1585) |
| REQ-10798 | CÓDIGO | — | PENDIENTE · Qué falta (inventario frente 5, 21-11-2026, 3.er lote): la línea discreta «Opera en destino» de la ficha ya existe (bloque 15, REQ-10833); faltan los datos de contacto y asistencia en destino de Tangol (dato  |
| REQ-10891 | DATOS | — | CUMPLIDO en código (26-11-2026, constructora Fable: guardián `src/trips/lib/imports-coherencia.test.ts` 2 pruebas y `src/trips/lib/trip-facts.test.ts` +1, rojo → verde; `infoHalfDay` + `halfDay` en 6 idiomas; líneas «Dur |

## A medias (el estado no dice qué falta) (7)

| Folio | Tipo | Depende de | Estado |
|---|---|---|---|
| REQ-068 | (tabla vieja) | — | EN CURSO (revisión visual) · Qué falta (inventario frente 5, 22-11-2026, 4.º lote): pruebas `src/home/lib/sections.test.ts` y `src/tours/lib/menu.test.ts`; falta la revisión visual en celular del menú en el home y en una |
| REQ-1294 | (tabla vieja) | — | EN CURSO (la presentación la reemplaza REQ-1297; recordatorio, reintento y alta siguen aquí) · Qué falta (inventario frente 5, 22-11-2026, 5.º lote): 6 pruebas verdes hoy; la presentación la cubre REQ-1297; recordatorio  |
| REQ-1577 | (tabla vieja) | — | EN CURSO (revisión 17-11-2026, constructora): folio PLAN, sin marca propia en src; `TANGOL_ENABLED="true"` ya en `wrangler.jsonc:81` y REQ-1554 firmado; faltan por cerrar sus hijos: REQ-3370, REQ-3371 y REQ-3372 (filas d |
| REQ-10512 | DATOS | — | EN CURSO · Qué falta (inventario frente 5, 23-11-2026, 6.º lote; conteos = pruebas con el folio en el nombre en la suite completa de hoy, 4,640 verdes / 0 rojas): nada técnico: en D1 de producción (consulta de solo lectu |
| REQ-10521 | CÓDIGO | — | EN CURSO (tests verdes; PR) · Qué falta (inventario frente 5, 23-11-2026, 6.º lote; conteos = pruebas con el folio en el nombre en la suite completa de hoy, 4,640 verdes / 0 rojas): el estado «PR» está desfasado: código  |
| REQ-10979 | CÓDIGO | — | EN CURSO (2-12-2026, Opus 23:38 CDMX: `ownTrips` viaja compacto: fechas en tramos `[inicio, días]` que el navegador reconstruye igual (mismo filtro de fecha), sin `agencyId` ni `dayTrip`, y sin los «no» ni `durationMinut |
| REQ-11077 | CÓDIGO | — | EN CURSO (test `src/ops/lib/folios.test.ts` REQ-11077 rojo antes, verde después; `folio.ts revisar` local: 65 nuevos, 0 choques, 0 filas perdidas) |

## Sin clasificar (revisar a mano) (2)

| Folio | Tipo | Depende de | Estado |
|---|---|---|---|
| REQ-10981 | CÓDIGO | — | CUMPLIDO en código (2-12-2026, constructora Fable: `src/tangol/lib/catalog-rules.ts` (`TANGOL_COUNTRIES_OUT = []`, motivo con el folio nuevo), `src/tangol/lib/sync-plan.ts` (`tangolCountryCodes` lee `TANGOL_COUNTRIES_OUT |
| REQ-11015 | CÓDIGO | — | Travel Puzzle» |
