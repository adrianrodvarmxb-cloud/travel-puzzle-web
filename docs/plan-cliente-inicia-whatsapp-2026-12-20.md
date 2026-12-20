# Plan: el cliente del formulario inicia el WhatsApp con Mila (20-12-2026)

Frente #1560 · REQ-11689 a REQ-11693 (este repo) y REQ-112 (zoefel-mila). Estado: **FIRMADO por Adri el 20-12-2026 05:05 UTC** (a «1. Firmo el plan»: «1»), con remitente, horario y borrado como se proponen abajo.

## Petición del PO (literal)
- 19-12-2026 23:18 UTC: «te pedí que el acompañamiento te llevara a iniciar la conversación para lograr que la mayoría la inicien ellos».
- 19-12-2026 23:30 UTC, a «Llevarla al código: cuando alguien pide información en el sitio, Mila le manda un correo desde comercial@ con un botón que abre WhatsApp con un mensaje ya escrito. Si el cliente no escribe en unos días, Mila le manda un solo recordatorio por el mismo camino»: «Opción 1».
- 20-12-2026 05:02 UTC, días antes del recordatorio: «1» (2 días).

## 1. Auditoría (solo lectura, origin/main a97aa73 y zoefel-mila 083cbd9)
- YA EXISTE (REQ-11246, CUMPLIDO, `ACUSE_CONTACTO_ON = true` en código): acuse de texto fijo a quien manda /contacto o /asesores, con botón «Seguir por WhatsApp con Mila» y prellenado fijo por tema. `src/contact/lib/acuse.ts`, `src/contact/send.ts`, `src/contact/deps.ts`.
- Sale de `EMAIL_FROM` = reservas@ con respuesta a `EMAIL_REPLY_TO` = info@ (`wrangler.jsonc` 82-83). Su nota dice «no te volveremos a escribir», que choca con el recordatorio.
- El formulario no guarda nada en la base (REQ-248): hoy no hay con qué mandar un recordatorio.
- Nadie le avisa al sitio que el cliente ya escribió por WhatsApp.
- Piezas a reutilizar: código oculto de ancho cero (`src/cart/lib/mila.ts`; en Mila `src/catalogo/lib/carrito.js`; el origen usa 1 marca y el carrito 2), cron de cada minuto en `worker.ts` hacia `/api/cron/*`, llamadas de Mila al sitio por `/api/agente/*` con Bearer (`zoefel-mila src/catalogo/cliente.js`).
- Lección L-059: al cambiar quién envía, se revisan juntos remitente, firma, presentación y copias.

## 2. Qué cambia (por olas, en este orden)
1. **REQ-11690 + REQ-11692 (sitio):** tabla `ContactoSeguimiento` y ruta `POST /api/agente/contacto-inicio`.
2. **REQ-112 (zoefel-mila):** Mila lee el código del lead y avisa al sitio. Switch `CONTACTO_INICIO_ON = "false"`.
3. **REQ-11689 (sitio):** el acuse sale de comercial@, firmado por Mila, con el código oculto en el prellenado y sin «no te volveremos a escribir».
4. **REQ-11691 (sitio):** recordatorio único a las 48 h, tras `RECORDATORIO_CONTACTO_ON = false` en código.
5. **REQ-11693 (encendido):** con el OK visual del PO de los dos correos (capturas 390 y 1366) se encienden `RECORDATORIO_CONTACTO_ON` y `CONTACTO_INICIO_ON`. Son correos a clientes: OK del PO en el momento.

Valores por omisión que el PO puede cambiar en una línea:
- Remitente «Mila · Travel Puzzle <comercial@travelpuzzle.com.mx>», respuesta a comercial@ (regla del PO del 11-12-2026: Mila contesta por correo desde comercial@). Constante en código: el Worker está en el tope de 128 variables.
- El recordatorio sale entre 9:00 y 20:00 de la Ciudad de México; si las 48 h caen de noche, sale a las 9:00.
- La fila se borra a los 30 días de creada.
- Si el recordatorio no salió en 5 días (bandera recién encendida o una falla), ya no sale.
- Copias: ninguna. Adri, 20-12-2026 05:21 UTC: «estos no, solo notificación en caso de algo relevante» (REQ-11696, excepción a REQ-11472).
- Respuestas por correo a comercial@: Adri pidió «que lo haga Mila» (REQ-11697, plan aparte por firmar).
- Spam (REQ-247) no se guarda ni recibe nada.

## 3. Estructura de carpetas
Archivos nuevos:
```
migrations/00NN_contacto_seguimiento.sql      # número con `folio.ts migracion`
src/contact/lib/seguimiento.ts                # puro: código del lead, ¿toca recordatorio?, ¿toca borrar?
src/contact/lib/seguimiento.test.ts
src/contact/lib/recordatorio.ts               # puro: correo del recordatorio (texto fijo, es/en)
src/contact/lib/recordatorio.test.ts
src/contact/seguimiento.ts                    # I/O: guardar, marcar inicio, correr el recordatorio (deps por parámetro)
src/contact/seguimiento.test.ts
src/app/api/agente/contacto-inicio/route.ts   # solo arma deps y llama al dominio
src/app/api/cron/contacto/route.ts            # solo arma deps y llama al dominio
```
Además, `src/contact/correo-mila.ts`: el acuse y el recordatorio pasan por el filtro de INC-039 (`prepararCorreoMila`: firma de Mila, copias a Adri y Claudia) y quedan vigilados por los guardianes de REQ-11284 y REQ-11470.
Modificados: `src/contact/lib/acuse.ts` (remitente, firma, código oculto, nota), `src/notifications/lib/remitente-mila.ts` (alta en `ENVIOS_DE_MILA`), `src/contact/send.ts` (guarda la fila tras el acuse), `src/contact/deps.ts`, `src/contact/acuse.test.ts`, `worker.ts` (llama a `/api/cron/contacto` una vez por hora), `docs/requisitos.md`, `STATUS.md`.
zoefel-mila: nuevos `src/catalogo/lib/contactoInicio.js` y `tests/catalogo/contacto-inicio.test.js`; modificados `src/catalogo/cliente.js`, `src/handle-message.js`, `wrangler.toml`.

## 4. Unit tests (`npx vitest run <archivo>`, sin watch)
- Existente que se amplía: `src/contact/acuse.test.ts` (remitente, firma de Mila, código oculto, sin «no te volveremos a escribir»).
- Nuevos: `src/contact/lib/seguimiento.test.ts`, `src/contact/lib/recordatorio.test.ts`, `src/contact/seguimiento.test.ts` (sitio); `tests/catalogo/contacto-inicio.test.js` (Mila).
- Casos mínimos: 47 h no manda y 48 h sí; quien inició no recibe; nunca dos recordatorios; de noche espera a las 9:00; a los 30 días se borra; spam no se guarda; código inválido = 404 sin decir por qué; con la bandera apagada no sale nada.

## 5. SOLID
- SRP: código, reglas de tiempo y textos en `lib/` (puros); guardar y enviar en la raíz del dominio; rutas solo arman dependencias.
- OCP: el acuse y el recordatorio comparten `renderShell` y el botón; se agrega, no se reescribe.
- LSP: `submitContact` conserva su contrato (`{ ok }`); el seguimiento es opcional en sus deps.
- ISP: deps pequeñas (`guardar`, `marcarInicio`, `pendientes`, `send`).
- DIP: base, Resend y reloj entran por parámetro.

## 6. Verificación y /goal
- `/goal` (interactivo y sin supervisión): `npx vitest run -t "REQ-1169"` en este repo con 0 fallidas y al menos 20 verdes; `npx vitest run -t "REQ-112"` en zoefel-mila con 0 fallidas y al menos 6 verdes; `npx tsc --noEmit` con 0 errores; build y `npm run build:worker` en verde; humo 390/1366. Tope: 40 turnos. La evidencia es la salida de terminal pegada en cada PR.
- Sin humo verde: «NO PUBLICAR». No se escribe a ningún cliente real en pruebas (solo direcciones de prueba).
- Regreso: `RECORDATORIO_CONTACTO_ON = false`, `CONTACTO_INICIO_ON = "false"`; el acuse se revierte con su PR.
