# Avance por ola (REQ-11157)

Generado el 10-12-2026 por `npx tsx src/scripts/avance-por-ola.ts` desde `docs/requisitos.md` y `wrangler.jsonc`. No se edita a mano.
La ola sale de lo que dice cada fila («ola N»): una fila que no nombra ola no aparece aquí, y una que nombra dos aparece en ambas. «Quién la bloquea» es el motivo del inventario del frente 5 (REQ-10742) más el responsable de la fila. Solo se listan los folios abiertos; el encabezado de cada ola cuenta abiertos y total.

## Plan de la ficha única (`docs/plan-ficha-unica-2026-11.md` §7)

### Ola 0 · Orden de la casa · 1 abiertas de 3

| Folio | Estado | Bandera | Qué falta | Quién la bloquea |
|---|---|---|---|---|
| REQ-10647 | CUMPLIDO (prueba en verde y humo contra producción el 14 nov 2026; falta el merge) | — | nada técnico: el código y su prueba ya están en main (3 verdes hoy, `smoke-fichas-proveedores.test.ts`); el estado «PR/merge» está desfasado. Falta solo que la auditoría lo cierre como CUMPLIDO con esa evidencia. | Falta publicar (PR, humo o merge) · agente |

### Ola 2 · Arreglos sin datos nuevos · 1 abiertas de 4

| Folio | Estado | Bandera | Qué falta | Quién la bloquea |
|---|---|---|---|---|
| REQ-10571 | EN CURSO (el PO mandó 5 de las 12 preguntas el 16-11-2026 11:00 UTC y Hernán contestó el mismo día 14:49 UTC con `Enumerables.txt`: mismo e… | — | ver «Estado» | Tercero (proveedor u otra empresa) · PO |

### Ola 3 · Taxonomía · 0 abiertas de 2

Sin folios abiertos.

### Ola 4 · Geografía · 1 abiertas de 3

| Folio | Estado | Bandera | Qué falta | Quién la bloquea |
|---|---|---|---|---|
| REQ-10746 | CUMPLIDO (17-11-2026): `src/ops/lib/migracion-una.test.ts` 5/5, `src/ops/migracion-una-workflow.test.ts` 4/4; corridas reales en producción… | — | ver «Estado» | Falta publicar (PR, humo o merge) · Claude |

### Ola 5 · Cercanía y transporte · 0 abiertas de 4

Sin folios abiertos.

### Ola 6 · Modelo común · 0 abiertas de 7

Sin folios abiertos.

### Ola 7 · Plantilla · 4 abiertas de 37

| Folio | Estado | Bandera | Qué falta | Quién la bloquea |
|---|---|---|---|---|
| REQ-10641 | PENDIENTE | — | espera FichaView (ola 7, Opus); falta la prueba automática de accesibilidad en el humo a 390/1366. | Ola posterior del plan · agente |
| REQ-10798 | PENDIENTE | — | la línea discreta «Opera en destino» de la ficha ya existe (bloque 15, REQ-10833); faltan los datos de contacto y asistencia en destino de Tangol (dato del acuerdo v4 firmado, en el expediente; nunca al repo lo confidencial) y su salida en… | Carga de datos o migración · agente |
| REQ-10870 | EN CURSO (24-11-2026, constructora Fable 2:38: `npx vitest run src/ficha src/trips/ficha-ld.test.ts src/components/ficha` 221/221; humo del… | `FICHA_UNICA_TRIP_ENABLED`=true, `TRIP_CALENDAR_ENABLED`=true, `BIGBUS_OCTO_ENABLED`=false | ver «Estado» | Decisión, firma u OK del PO · agente |
| REQ-10872 | EN CURSO (24-11-2026, constructora Fable 14:38: `src/ficha/lib/trip-city.test.ts` 4/4, `src/ficha/trip-city.test.ts` 3/3, `src/ficha/page.t… | — | ver «Estado» | A medias (el estado no dice qué falta) · agente |

### Ola 8 · Paso de reserva único · 8 abiertas de 24

| Folio | Estado | Bandera | Qué falta | Quién la bloquea |
|---|---|---|---|---|
| REQ-10646 | EN CURSO (definición del PO, 10-12-2026 17:58 UTC: se sigue la regla de cada proveedor, edades y tarifas, como Viator, GetYourGuide y Civit… | — | ver «Estado» | Abogado · PO |
| REQ-10952 | EN CURSO (27-11-2026, constructora Fable, PR 1: `src/booking/lib/flow.ts` puro: `bookingFlowUnicoOn` (bandera `BOOKING_FLOW_UNICO_ENABLED` … | `BOOKING_FLOW_UNICO_ENABLED`=preview | ver «Estado» | Decisión, firma u OK del PO · agente |
| REQ-10558 | CUMPLIDO en código (5-12-2026, ola 8 PR 4a, sesión viva): `gateway/lib/tangol-booking.js` + `tangol-operations.js` + `handler.js` + `server… | — | ver «Estado» | Ola posterior del plan · agente |
| REQ-10561 | CUMPLIDO en código la parte de armar `MakeBooking` y clasificar su respuesta (5-12-2026, ola 8 PR 4a: `makeBookingPayload` cuenta Adu/Child… | — | ver «Estado» | Ola posterior del plan · agente |
| REQ-10565 | CUMPLIDO en código (6-12-2026, constructora Fable, PR 4b: `src/tangol/booking.ts` `reserveAfterHold` + `src/tangol/lib/booking-decision.ts`… | `STRIPE_HOLD_ENABLED`=true | ver «Estado» | Tercero (proveedor u otra empresa) · agente |
| REQ-10566 | EN CURSO (6-12-2026 noche, PR 4c-ii: `webhookDeps` ya conecta `afterHeld` con `tangolHeldHookFromEnv` solo con `TANGOL_RESERVA_AUTO_ENABLED… | `TANGOL_RESERVA_AUTO_ENABLED`=false | ver «Estado» | Tercero (proveedor u otra empresa) · agente |
| REQ-11165 | PENDIENTE | — | PENDIENTE (el estado no dice qué falta) | Sin iniciar (el estado no dice qué falta) · agente |
| REQ-11166 | PENDIENTE | — | PENDIENTE (el estado no dice qué falta) | Sin iniciar (el estado no dice qué falta) · agente |

### Ola 9 · Moneda del visitante · 0 abiertas de 7

Sin folios abiertos.

### Ola 10 · Carrito · 3 abiertas de 8

| Folio | Estado | Bandera | Qué falta | Quién la bloquea |
|---|---|---|---|---|
| REQ-10787 | PENDIENTE | — | PENDIENTE (el estado no dice qué falta) | Decisión, firma u OK del PO · agente |
| REQ-10951 | PENDIENTE (camino autorizado el 26-11-2026; falta la preview con la bandera encendida y las capturas) | `CART_ADD_ENABLED`=false, `CART_PAYMENTS_ENABLED`=true | ver «Estado» | Falta publicar (PR, humo o merge) · agente / PO (OK visual) |
| REQ-11163 | EN CURSO | — | EN CURSO (el estado no dice qué falta) | A medias (el estado no dice qué falta) · agente (Fable) |

### Ola 11 · Mila en la ficha y recorrido de Mila · 1 abiertas de 6

| Folio | Estado | Bandera | Qué falta | Quién la bloquea |
|---|---|---|---|---|
| REQ-10806 | PENDIENTE | — | sin código en este repo: es un PR en zoefel-mila con el mensaje §N y conversaciones de prueba (ranura Fable, ola 11) y, para el número real, la firma del PO en el momento. | Decisión, firma u OK del PO · agente |

### Ola 12 · Opciones, adicionales y filtros · 2 abiertas de 12

| Folio | Estado | Bandera | Qué falta | Quién la bloquea |
|---|---|---|---|---|
| REQ-10944 | EN CURSO (2-12-2026, constructora Fable): migración `migrations/0036_tour_option.sql` en main (#785) con `src/tangol/migration-0036.test.ts… | `FICHA_ADDONS_ENABLED`=false, `TANGOL_OPTIONS_TABLE_ON`=no está en wrangler.jsonc | ver «Estado» | Decisión, firma u OK del PO · agente / PO |
| REQ-11171 | EN CURSO (imports listos y validados con el esquema: 296 viajes, 0 errores; falta la escritura en producción tras el merge) | `FICHA_ADDONS_ENABLED`=false | ver «Estado» | Falta publicar (PR, humo o merge) · agente |

### Ola 13 · Cobro · 1 abiertas de 2

| Folio | Estado | Bandera | Qué falta | Quién la bloquea |
|---|---|---|---|---|
| REQ-10643 | PENDIENTE | — | espera ola 13 y el candado de pagos del PO (OK uno por uno). | Decisión, firma u OK del PO · agente |

### Ola 14 · Contenido y legal · 2 abiertas de 5

| Folio | Estado | Bandera | Qué falta | Quién la bloquea |
|---|---|---|---|---|
| REQ-10790 | PENDIENTE | — | sin código: el inciso (d) va dentro de §C; se cumple con el mismo PR de REQ-10789 (misma pregunta del PO). | Pieza sin construir o en borrador · agente |
| REQ-10802 | PENDIENTE | — | sin código: no existen todavía las versiones traducidas de T&C, Privacidad ni Cookies (hoy /en/terminos, /en/privacidad y /en/cookies responden 302); depende de REQ-10638 (ola 14). Al generarlas, §J al inicio y al pie con test. | Pieza sin construir o en borrador · agente |

### Ola 15 · Rendimiento · 2 abiertas de 12

| Folio | Estado | Bandera | Qué falta | Quién la bloquea |
|---|---|---|---|---|
| REQ-11139 | PENDIENTE (PO) | — | ver «Estado» | Tarea a mano del PO · — |
| REQ-11164 | CUMPLIDO en código (10-12-2026: `cookies-banner-layout.ts`, `CookiesBanner.tsx`; `cookies-banner-layout.test.ts` 5/5); falta OK visual del … | — | ver «Estado» | Sin clasificar (revisar a mano) · agente (Fable) |

### Ola P · Alta de proveedores · 0 abiertas de 1

Sin folios abiertos.

## Auditoría del 4-12-2026, fase 2 (frente #888)

### Ola 1 · 0 abiertas de 1

Sin folios abiertos.

### Ola 1a · 0 abiertas de 1

Sin folios abiertos.

### Ola 2 · 1 abiertas de 13

| Folio | Estado | Bandera | Qué falta | Quién la bloquea |
|---|---|---|---|---|
| REQ-11058 | EN CURSO (ola 2, PR #927; tests verdes 5-12-2026: `gateway/lib/dedupe-store.test.js`; código listo, falta subir la pasarela a cPanel) | — | ver «Estado» | Ola posterior del plan · agente |

### Ola 3b · 2 abiertas de 2

| Folio | Estado | Bandera | Qué falta | Quién la bloquea |
|---|---|---|---|---|
| REQ-11013 | EN CURSO (ola 3b; tests verdes 5-12-2026: `perf/lib/card-image.test.ts`; falta OK visual del PO) | — | ver «Estado» | Ola posterior del plan · agente |
| REQ-11060 | EN CURSO (ola 3b, PR #939; video de 128 px de 32 KB + cuadro inicial de 2 KB; tests verdes 5-12-2026: `perf/lib/logo.test.ts`; falta OK vis… | — | ver «Estado» | Ola posterior del plan · agente |

### Ola 3c · 1 abiertas de 1

| Folio | Estado | Bandera | Qué falta | Quién la bloquea |
|---|---|---|---|---|
| REQ-11017 | EN CURSO (ola 3c; franja abajo en celular y tarjeta de 360 px abajo a la derecha en escritorio, pintada tras whenIdle; tests verdes 5-12-20… | — | ver «Estado» | Abogado · agente |

### Ola 4 · 2 abiertas de 2

| Folio | Estado | Bandera | Qué falta | Quién la bloquea |
|---|---|---|---|---|
| REQ-11062 | PENDIENTE (Fase 2, ola 4) | — | ver «Estado» | Ola posterior del plan · agente |
| REQ-11063 | PENDIENTE (Fase 2, ola 4) | — | ver «Estado» | Ola posterior del plan · agente |

### Ola 5 · 1 abiertas de 1

| Folio | Estado | Bandera | Qué falta | Quién la bloquea |
|---|---|---|---|---|
| REQ-11008 | PENDIENTE (Fase 2 aprobada: «Autopilot + OK visual», PO, 4-12-2026 ~14:00 CDMX, revisión punto por punto con opción múltiple (frente #888))… | — | cálculo de hoy: 149 filas de la tabla con estado CUMPLIDO cuyo folio no aparece en `src/`, `gateway/` ni `tests/` (sin separar tipo; p. ej. REQ-033, 067, 069, 070); la guarda `src/ops/requisitos-evidencia.test.ts` solo cubre filas tipo CÓD… | Decisión, firma u OK del PO · agente |

### Ola 15 · 2 abiertas de 2

| Folio | Estado | Bandera | Qué falta | Quién la bloquea |
|---|---|---|---|---|
| REQ-11010 | PENDIENTE (Fase 2 aprobada: «Autopilot + OK visual», PO, 4-12-2026 ~14:00 CDMX, revisión punto por punto con opción múltiple (frente #888))… | — | nada construido con el folio: `REMOTE_OK` (`src/perf/lib/image.ts:18`) no incluye `www.tangol.com`, así que sus fotos salen sin `/cdn-cgi/image/`; falta que el PO agregue el origen en Images › Transformations (candado del panel), luego sum… | Tercero (proveedor u otra empresa) · agente + PO (origen permitido en Transf… |
| REQ-11035 | PENDIENTE (Fase 2 aprobada: «Autopilot + OK visual», PO, 4-12-2026 ~14:00 CDMX, revisión punto por punto con opción múltiple (frente #888)) | — | `/tours` sigue mandando `ownTripsCompact` en el HTML (`src/app/tours/page.tsx:149`) y Poppins precarga 5 pesos, 300 a 700 (`src/app/layout.tsx`, `preload: true`); falta diferirlo al abrir mapa o chips, precargar solo 400/600/700 y medir an… | Ola posterior del plan · agente |

## Otros planes

Folios anteriores a REQ-10546 que dicen «ola N» de otro plan (Tangol, taxonomía, ola 3 de precio por fecha): 20. No se reparten en las olas de la ficha única para no mezclar planes.
