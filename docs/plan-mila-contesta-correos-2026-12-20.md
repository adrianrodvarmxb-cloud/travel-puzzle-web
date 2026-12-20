# Plan: Mila contesta sola los correos del cliente del formulario (20-12-2026)

Frente #1560 · REQ-11697 (este repo) y REQ-113 (zoefel-mila). Estado: **FIRMADO por Adri el 20-12-2026 19:04 UTC** (a «1. Firmar el plan»: «1»). Código en PR #1561 y zoefel-mila #290, apagado.
Se publica todo junto con el plan anterior (`docs/plan-cliente-inicia-whatsapp-2026-12-20.md`): Adri, 20-12-2026 19:02 UTC, eligió «3» (esperar y publicar junto). PR #1561 y zoefel-mila #290 siguen abiertos sin fusionar.

## Petición del PO (literal)
- 20-12-2026 05:21 UTC: «Respuestas: si un cliente contesta el correo … su respuesta llega a comercial@ y nadie la contesta automáticamente. … que lo haga mila»; «Copias: … estos no soolo notoficacion en caso dealgo relevante».
- 20-12-2026 05:24 UTC, a «1. Mila contesta sola / 2. Mila redacta y tú apruebas / 3. Texto fijo y aviso»: «Mila contesta sola».

## 1. Auditoría (solo lectura)
- Hoy nada contesta correos de clientes. Las copias de comercial@ entran por el Worker (`worker.ts`, `email`) a `/api/proveedores/correo` → `procesarEntrante`, que es de proveedores y deja «sin_proveedor» lo que no reconoce.
- Mila ya atiende Instagram y Messenger con el mismo agente que WhatsApp: `handleIncoming` con un canal y un «wa» propio (`zoefel-mila src/social/handleSocial.js`). El correo usa ese mismo camino.
- El sitio ya le habla a Mila firmado: `MILA_AVISOS_URL` + `MILA_AVISOS_SECRET` (`src/acompanamiento/aviso-mila.ts` → `/api/avisos/reserva`). Sin variables nuevas (el Worker está en el tope de 128).
- Filtros que ya existen y se reusan: `tipoEntrante` (automático, rebote), `autenticacionFallida` (SPF/DKIM), `prepararCorreoMila` (firma de Mila), `avisarPO`.

## 2. Qué cambia (por olas)
1. **REQ-113 (zoefel-mila):** ruta `POST /api/avisos/correo-cliente` (Bearer `MILA_AVISOS_SECRET`). Pasa el correo por `handleIncoming` con canal «correo» (ficha por correo, sin botones, imágenes ni plantillas) y devuelve el texto de Mila y si hay que avisar al equipo. Mismas reglas de venta (no inventa precios, vende sin presionar), contesta en el idioma del cliente y lo invita a seguir por WhatsApp. Switch `CORREO_CLIENTE_ON = "false"`.
2. **REQ-11697 (sitio):** en `/api/proveedores/correo`, si quien escribe es un cliente del formulario con fila vigente (correo idéntico, SPF/DKIM bien, que no sea automático ni rebote), se marca que ya inició (no sale el recordatorio). Su texto, sin lo citado, va a Mila, y su respuesta sale en el mismo hilo («Re: asunto», In-Reply-To y References) desde comercial@ con la firma de Mila y sin copias. Si Mila no puede resolver o el cliente pide a una persona, sale el aviso a Adri y Claudia (`avisarPO`), y solo eso. Interruptor en código `CORREO_CLIENTE_ON = false`.
3. **Encendido (con REQ-11693):** se migra la tabla 0054 y se encienden juntos el recordatorio, el aviso de Mila y las respuestas por correo, con el OK del PO tras ver las conversaciones de prueba.

Valores por omisión que el PO puede cambiar en una línea:
- Tope de 5 respuestas de Mila por cliente al día; pasado eso, aviso a Adri y Claudia (evita bucles con respuestas automáticas).
- Solo correos de los clientes del formulario de los últimos 30 días (la misma fila). Cualquier otro correo a comercial@ sigue como hoy.
- Si Mila tarda o falla, no sale nada y llega el aviso a Adri y Claudia con el correo del cliente.

## 3. Estructura de carpetas
Sitio, nuevos:
```
src/contact/lib/correo-cliente.ts        # puro: ¿es un lead vigente?, quitar lo citado, «Re:» y encabezados del hilo, tope diario
src/contact/lib/correo-cliente.test.ts
src/contact/correo-cliente.ts            # I/O: marcar inicio, pedir a Mila, mandar la respuesta, avisar (deps por parámetro)
src/contact/correo-cliente.test.ts
src/contact/correo-cliente-deps.ts       # dependencias reales (D1, Mila por el puente de avisos, Resend, aviso al PO)
```
Las columnas `respuestasDia` y `respuestas` van en la misma migración 0054, que aún no se aplica (no hace falta una nueva).
Sitio, modificados: `src/app/api/proveedores/correo/route.ts` (deriva el correo del cliente antes de proveedores), `src/contact/seguimiento.ts`, `docs/requisitos.md`, `STATUS.md`.
zoefel-mila, nuevos: `src/correo/lib/correoCliente.js`, `src/correo/correoCliente.js`, `src/runtime/correoCliente.js`, `tests/correo/correo-cliente.test.js`. Modificados: `worker/routes.js`, `worker/index.mjs`, `src/handle-message.js` (canal «correo» y su pista), `src/social/lib/identity.js` (llave `co_`), `src/followups/followups.js` (sin seguimientos de WhatsApp para `co_`), `src/runtime/whatsappWebhook.js` (`catalogoDeps` compartido), `wrangler.toml`.
El aviso cuando el cliente pide una persona lo da Mila con su regla de siempre (antecedente primero), igual que en WhatsApp; el sitio solo avisa si Mila falla, si la respuesta no sale o si se pasa el tope.

## 4. Unit tests (`npx vitest run <archivo>`, sin watch)
- Nuevos: los cuatro `*.test` de arriba.
- Conversaciones de prueba por correo (zoefel-mila, CLAUDE.md §4): precio, «está caro», pago en partes, pregunta fuera de catálogo y «quiero hablar con una persona» (debe avisar).
- Casos mínimos: un correo de alguien que no es lead no llega a Mila; uno automático o con SPF/DKIM fallido no se contesta; el sexto del día no se contesta y avisa; la respuesta va en el hilo, sin copias y con la firma de Mila; si Mila falla no sale nada y avisa; contestar por correo cuenta como inicio; con los switches apagados no pasa nada.

## 5. SOLID
- SRP: reglas puras en `lib/`; I/O en la raíz del dominio; rutas solo arman dependencias.
- OCP: el correo es un canal más de `handleIncoming`, como Instagram y Messenger; no se reescribe el agente.
- LSP: el «wa» del correo cumple la misma interfaz que el de WhatsApp (`sendText`), solo junta el texto.
- ISP y DIP: deps pequeñas por parámetro (base, Mila, envío, aviso, reloj).

## 6. Verificación y /goal
- `/goal`: `npx vitest run -t "REQ-11697"` en el sitio con 0 fallidas y al menos 10 verdes; `npx vitest run -t "REQ-113"` en zoefel-mila con 0 fallidas y al menos 8 verdes, incluidas las 5 conversaciones de prueba; `npx tsc --noEmit` 0 errores; build y `npm run build:worker` en verde; humo 390/1366. Tope: 40 turnos. La evidencia es la salida de terminal pegada en cada PR.
- Nunca se escribe a un cliente real en pruebas.
- Regreso: `CORREO_CLIENTE_ON` en false en los dos repos.
