# Plan do-plan · Seguimientos a proveedores hechos por Mila con aviso por WhatsApp (REQ-10975)

Pedido del PO (1 dic 2026, disparo de la constructora): «lee `claude/pedido-seguimiento-proveedores-mila-2026-12-01.md` (seguimientos a proveedores hechos por Mila con aviso por WhatsApp). Depende de REQ-10967. Empieza por el plan do-plan y las tres decisiones A, B y C para el PO; no envíes nada a proveedores todavía.»

**Lectura que tomó la constructora** (el documento del pedido vive en el Proyecto «Travel Puzzle» y esta sesión solo lee «Zoefel IA»; si el pedido dice otra cosa, este plan se corrige antes de la firma): Mila hace sola los seguimientos a proveedores que hoy quedan como borradores (recordatorios de preguntas abiertas a los 5 y 10 días hábiles, «sin respuesta» y reintento a los 2 meses, propuesta de cierre de preguntas) y **cada paso le llega al PO a su WhatsApp** por el puente de Mila (`AVISOS_ON`, zoefel-mila REQ-035/045), no por correo. REQ-10967 («Avisos de las agentes (Constructora) al WhatsApp del PO por el puente de Mila», folio apartado el 1-12-2026 06:43 UTC, todavía sin fila ni PR) es la pieza que generaliza ese aviso; este plan la usa, no la construye.

**Nada sale a un proveedor con este plan.** Solo se construye tras bandera apagada; el candado REQ-10850 (ninguna pregunta sale sin la revisión completa del proveedor) y REQ-10762 (`PROVEEDORES_BORRADORES_MODO = "manual"`, #681 no se fusiona) siguen vigentes hasta que el PO firme el gate 1.

## 1. Auditoría (solo lectura, `main` al 1-12-2026 `f82705a`)

Lo que ya existe y este plan reutiliza:
- `src/proveedores/lib/seguimiento.ts` (REQ-1293, 32 líneas): `siguienteAccion` decide `recordatorio` (día 5 y 10 hábiles), `marcar_sin_respuesta`, `reintento` (2 meses). Puro, con test.
- `src/proveedores/diario.ts` (REQ-1293/1294/10693): la revisión diaria de Mila. **Nunca envía directo**: deja cada correo como borrador programado (`deps.borrador`) dentro del horario del proveedor (`lib/programacion.ts`, 5:00–16:00 de su hora).
- `src/proveedores/lib/borradores.ts` (REQ-10693/10762): bandeja `/admin/borradores` (D1, migración 0034). `modoBorradores`: `"manual"` = nada sale solo, el PO manda cada uno con «Enviar ya»; `"auto"` = sale a su hora si no se cancela. `avisoInterno` arma el aviso al PO (texto distinto por modo). `ENVIOS_MANUALES_PARA_AUTO = 3` (#681 espera el 3.er envío manual).
- `src/proveedores/deps.ts` líneas 29–46: `avisar(numero, texto)` hace POST al puente de Mila (`MILA_AVISOS_URL` = `…/api/avisos`, Bearer `MILA_AVISOS_SECRET`, `plantilla: "resumen_proveedores"`); `avisarPO(asunto, texto)` **ya intenta WhatsApp primero** (al primer número de `RESUMEN_DESTINOS` o `TARIFAS_AVISO_A`) y cae a correo interno (adrianrodvar@ con copia a Claudia) si el puente falla.
- `src/proveedores/lib/preguntas-carga.ts` (REQ-10850): `REVISIONES` por proveedor; sin revisión completa, `validarCarga` no carga preguntas. Hoy: 6 de los 7 publicados revisados; Inca World parcial (#784).
- `src/proveedores/entrante.ts` + issue #679 (G3-A del plan REQ-3457): con una respuesta del proveedor, Mila propone al PO qué preguntas parecen contestadas; no las cierra sola.
- `src/app/api/cron/proveedores/route.ts`: cron del diario y resumen semanal (lunes 9:00 CDMX, REQ-1568) por el puente.
- zoefel-mila `src/avisos/puente.js` + `lib/puente.js` (REQ-035/045): POST `/api/avisos` con `{negocio, numero, texto, plantilla?}`; solo números de `AVISOS_PERMITIDOS` (Secret del PO, 3 números); fuera de la ventana de 24 h Meta rechaza el texto y el puente responde 502 (**hoy no manda plantilla aunque llegue `plantilla`**: `wa.sendText` solo). `AVISOS_ON = "true"` desde el 17-11-2026.
- `docs/plan-mila-seguimientos-proveedores.md` (REQ-3457, firmado 12-11): G1 (Mila manda recordatorios con doble verificación: tablero + hilo completo), G2 (no negocia), G3 (propone, el PO cierra), G4 (un correo por proveedor, no más de uno al día a la misma persona), G5 (arranque con los 7 publicados).

Huecos reales (lo que falta para que «Mila hace el seguimiento y te avisa por WhatsApp» sea cierto):
1. **Los avisos no son confiables fuera de 24 h.** Si el PO no le ha escrito a Mila en las últimas 24 h, el texto del puente rebota (502) y el aviso cae a correo. Hace falta la plantilla `utility` de Meta en el puente (candado: plantillas de Meta = OK del PO) o aceptar el correo como respaldo.
2. **Nada sale solo.** Con `"manual"` Mila solo deja borradores; el seguimiento lo termina el PO con «Enviar ya». Pasar a `"auto"` es #681 (REQ-10812), que espera el 3.er envío manual y el OK del PO.
3. **El PO no puede actuar desde WhatsApp.** El aviso trae el enlace al panel; cancelar o mandar exige abrir `/admin/borradores`. Una respuesta del PO a Mila («cancela 3», «manda 3») hoy no hace nada.
4. **REQ-10967 sin construir:** el aviso al PO es específico de proveedores (`avisarPO` en `deps.ts`); no hay una pieza común para «aviso de agente al PO» con tipo, folio y enlace.

## 2. Estructura de carpetas (tras la firma; un PR por pieza)

Nuevos (travel-puzzle-web):
- `src/proveedores/lib/aviso-seguimiento.ts` (puro): arma el texto de cada aviso de seguimiento al PO desde el evento (`borrador_listo`, `enviado`, `respuesta_recibida`, `sin_respuesta`, `reintento`, `propuesta_cierre`): proveedor, qué, cuándo, enlace al panel y, si el gate 1 = B, la orden corta para contestar («cancela <n>»). Sin netos, sin nombres de contacto del proveedor en el texto.
- `src/proveedores/lib/aviso-seguimiento.test.ts`.
- `src/proveedores/lib/veto-whatsapp.ts` (puro, solo si gate 1 = B): interpreta la respuesta del PO («cancela 3», «manda 3», «ok») y la convierte en la acción de la bandeja (`aplicarAccion` de `borradores.ts`).
- `src/proveedores/lib/veto-whatsapp.test.ts`.
- `src/app/api/proveedores/veto/route.ts` (I/O, solo si gate 1 = B): recibe de zoefel-mila la respuesta del PO (misma firma Bearer que el puente, al revés) y aplica la acción.

Modificados (travel-puzzle-web):
- `src/proveedores/deps.ts`: `avisarPO` usa `aviso-seguimiento.ts` y deja de caer a correo en silencio: si el puente responde 502 (fuera de 24 h), manda la **plantilla** (gate 2) o el correo, y lo registra.
- `src/proveedores/diario.ts` y `borradores.ts`: emiten el evento con su tipo (hoy solo «borrador listo»); sin cambiar la decisión de `siguienteAccion`.
- `wrangler.jsonc`: `PROVEEDORES_AVISO_WHATSAPP = "false"` (nueva, nace apagada; apagada = todo como hoy). `PROVEEDORES_BORRADORES_MODO` no se toca aquí (#681).
- `docs/requisitos.md`, `STATUS.md`, `docs/seguimiento-mila-2026-11.md` (fila nueva).

Modificados (zoefel-mila, un PR aparte, paridad REQ-035):
- `src/avisos/puente.js`: con `plantilla` y 502 por ventana cerrada, reintenta con la plantilla `utility` aprobada (gate 2 = A); sin plantilla aprobada, 502 como hoy.
- `src/avisos/lib/puente.js`: `decidirAviso` acepta `tipo` y `folio` opcionales (REQ-10967) para el texto común.
- Solo si gate 1 = B: `src/avisos/respuesta-po.js` (I/O) + `lib/respuesta-po.js` (puro): una respuesta del PO (número permitido) a un aviso de seguimiento se reenvía al sitio (`PROVEEDORES_VETO_URL`, Bearer). Tras `AVISOS_RESPUESTA_ON = "false"`.

## 3. Unit tests (rojo → verde, folio en el nombre)
- `npx vitest run src/proveedores/lib/aviso-seguimiento.test.ts` (nuevo): un texto por tipo de evento, sin netos ni contactos, con enlace; con y sin orden de veto.
- `npx vitest run src/proveedores/lib/veto-whatsapp.test.ts` (nuevo, gate 1 = B): «cancela 3» → cancelado; «manda 3» → enviado ya; texto que no se entiende → nada y aviso de «no entendí».
- `npx vitest run src/proveedores/borradores.test.ts` (existe): el aviso al PO lleva el tipo del evento; en modo manual sigue sin salir nada.
- `npx vitest run src/proveedores/proveedores-io.test.ts` (existe): `avisarPO` con 502 del puente → plantilla o correo, nunca silencio.
- zoefel-mila: `npx vitest run tests/avisos` (existe; +1 por plantilla, +N por respuesta del PO) y `npx vitest run tests/guardian`.
- Suite completa, `npx tsc --noEmit`, build y humo 390/1366 antes de fusionar; en zoefel-mila `npm run build:worker` y las conversaciones de prueba.

## 4. SOLID
- SRP: el texto del aviso (puro) separado del envío (deps) y de la decisión del seguimiento (`seguimiento.ts`, sin cambios).
- OCP: eventos nuevos se agregan al mapa de `aviso-seguimiento.ts` sin tocar `diario.ts`.
- LSP: `avisarPO` conserva su firma `(asunto, texto)`; el tipo de evento es opcional.
- ISP: el veto recibe solo `{ id, accion }`; no ve el borrador completo.
- DIP: puente, bandeja y reloj llegan por parámetro; `lib/` no hace `fetch`.
- Lo que no cumple: el fallback a correo sigue dentro de `deps.ts` (I/O mezclada con la política de respaldo); se deja así para no mover lo que ya funciona y se anota.

## 5. Gates para el PO (uno por uno; sin firma no se construye)

- **G1 · Qué hace Mila sola (REQ-10976).**
  - A) **Sigue «manual»:** Mila deja el borrador y te avisa por WhatsApp; nada sale hasta tu «Enviar ya» en el panel (hoy, sin cambio de modo).
  - B) **Auto con veto por WhatsApp (recomendada):** el recordatorio del día 5/10 sale solo a la hora programada del proveedor; antes recibes el aviso y puedes contestar «cancela <n>» o «manda <n>» a Mila. Exige #681 (modo «auto») y el veto construido; arranca con los 7 publicados (G5 de REQ-3457).
  - C) **Auto sin veto:** sale solo; el aviso es informativo. Más rápido, menos control.
- **G2 · Cómo te llega el aviso (REQ-10977).**
  - A) **Plantilla `utility` de Meta en el puente (recomendada):** llega siempre, aun fuera de la ventana de 24 h. Necesita que apruebes y cargues la plantilla en Meta (candado: plantillas de Meta); texto propuesto en `docs/plantillas-meta.md` de zoefel-mila.
  - B) **Texto libre + correo de respaldo (hoy):** llega por WhatsApp solo si le escribiste a Mila en las últimas 24 h; si no, correo.
  - C) **Resumen diario a las 9:00 CDMX** con todo lo del día (una plantilla al día) y nada al momento.
- **G3 · Qué cuenta como seguimiento de Mila (REQ-10978).**
  - A) **Solo recordatorios de preguntas ya revisadas** (REQ-10850) a los 7 publicados y «sin respuesta» a los 10 días.
  - B) **A + propuesta de cierre de preguntas** cuando el proveedor contesta (#679, G3-A: Mila propone, tú cierras desde el aviso con «ok <n>») **y reintento a los 2 meses** (recomendada).
  - C) **B + proveedores nuevos de la tanda del día:** Mila también deja listo el primer correo de presentación. Hoy ese primer correo lo mandas tú (REQ-1297); elegir C reemplaza REQ-1297.

## 6. Publicación
Todo nace apagado (`PROVEEDORES_AVISO_WHATSAPP`, `AVISOS_RESPUESTA_ON`). Orden: (1) aviso con tipo + plantilla (G2), (2) veto (si G1 = B), (3) modo «auto» (#681, con el 3.er envío manual o tu OK), (4) encender. Un PR por paso; humo verde entre deploys; nada sale a un proveedor hasta el paso 4 y solo lo que REQ-10850 ya revisó. Quedan fuera de la autorización global y se te preguntan en el momento: la plantilla en Meta y cualquier mensaje a proveedores.
