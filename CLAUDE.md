# CLAUDE.md — travel-puzzle-web

Sigue el estándar do-plan y las reglas fijas de Adri:
- Plan antes de código (auditoría, estructura de carpetas, unit tests, SOLID, gates A/B/C uno por uno) y firma del PO.
- Lógica pura en `src/<dominio>/lib/`; la raíz del dominio hace I/O y recibe sus dependencias por parámetro.
- Tests primero con `npx vitest run <archivo>`; antes de publicar: suite completa, build y revisión visual (escritorio y celular).
- No borrar código: lo que se deja de usar se oculta de forma reversible.
- Rama + PR por tarea; nunca push a `main` ni force-push; merge solo con OK del PO (merge = publicar).
- Candados con OK explícito: deploy, DNS, secretos/variables, pagos, migraciones, datos de producción, borrar archivos o ramas.
- Lo que no existe va tras bandera en `false`; el copy solo promete lo que hay en producción.
- Typecheck: `data/countries.json` no está en el repo; usar el fixture temporal y no commitearlo.
- Al cerrar un frente: actualizar `STATUS.md`. Gates firmados en `docs/`.

## Autopilot general (REQ-10712, regla del PO, 15-11-2026: «aplicalo a todo necesitamos avanzar»)
- En cualquier frente con plan firmado por el PO, un PR con suite, build y humo 390/1366 en verde se fusiona, se aplican las migraciones de ese plan y se encienden sus banderas y variables sin pedir OK; se le avisa al PO de cada paso con la evidencia. Esto reemplaza, para esos casos, el «merge solo con OK del PO» y los candados de migraciones y banderas de este archivo. El blindaje de publicación sigue completo: sin humo verde, «NO PUBLICAR».
- Sigue igual: las decisiones de producto y cada lista de reclasificación se le preguntan al PO, una por una, antes de aplicarlas; los valores de secretos los carga el PO y nunca se escriben en el chat ni en el repo; nunca push a `main` ni force-push.
- Se confirman con el PO en el momento, una por una, porque no se pueden deshacer: cobros o reembolsos reales, DNS, borrar datos o ramas, y mensajes o correos a clientes, leads o proveedores escritos por un agente que no sea Mila.
- Autorización global (REQ-10743, PO, 16-11-2026 16:20 CDMX: «agrega todos los merge en constructora en autopilot […] que sea toda la autorización global», y a la pregunta de alcance respondió «Todo, salvo lo irreversible (Recomendado)»): el autopilot vale para todas las olas y frentes de este repo y de `zoefel-mila`, incluido el puente de avisos de Mila hacia el WhatsApp del PO. Sigue exigiendo suite, revisión de tipos (`npx tsc --noEmit`), build y humo en verde, un cambio por PR y aviso al PO de cada paso con la evidencia.
- Fuera de la autorización global, se le preguntan al PO en el momento: cobros o reembolsos reales y encender lo que cobra (carrito, paso de reserva), DNS, borrar datos o ramas, mensajes a clientes, leads o proveedores, plantillas de Meta y publicar un prompt nuevo de Mila en el número real. Los valores de secretos los carga el PO: un agente no los tiene y no los escribe.
- Revisión de tipos siempre (PO, 16-11-2026: «ok la revisión y hazlo siempre que exista posibilidad de error»): todo cambio de código corre `npx tsc --noEmit` antes de subirse, además de sus pruebas.

## Antes de preguntarle al PO (regla del PO, 17-12-2026: «por qué me preguntas esto si ya está definido»; REQ-11683)
Ninguna sesión, agente ni tarea programada le manda una tarjeta o pregunta al PO sin antes revisar, en este orden, y citar en la tarjeta lo que revisó:
1. Lo firmado: el ejemplar FIRMADO del contrato o convenio (no el borrador v-N) y sus anexos.
2. Lo escrito: el hilo de correo completo con el proveedor (cuerpo y adjuntos) y su expediente.
3. Lo decidido: la memoria del proyecto (`MEMORY.md` y sus documentos), `docs/` (gates firmados), `docs/requisitos.md` y este archivo.
4. La regla de decisión del PO (10-12-2026): decidir como los referentes (Viator, GetYourGuide, Civitatis) + lo que define cada proveedor.
- Decisiones de UX/UI (PO, 22-12-2026; REQ-11771): se resuelven con `docs/guia-ux-ui-referentes.md` (Nielsen Norman, Apple, Google y Baymard) sin preguntar. Solo se pregunta lo que la guía no resuelva, y las opciones salen de ahí, con su fuente. Antes de publicar algo visible siempre se revisan mejoras con la guía, no solo incumplimientos (PO, 22-12-2026; REQ-11823). No sustituye el OK visual antes de publicar. Y antes de cada tarjeta de diseño se revisa contra la guía, se aplican las mejoras y se cita la regla (PO, 22-12-2026 20:23 UTC).
- Toda decisión de marketing, pauta, imagen o redacción se apoya en manuales y guías oficiales o certificados, y la tarjeta cita la regla (PO, 23-12-2026 05:05 UTC).
- Los errores que se encuentren se corrigen de inmediato sin preguntar; antes de una tarjeta se resuelve con las guías de referentes; a tarjeta solo llega el OK visual, dinero, legal o irreversible (PO, 23-12-2026 06:08 UTC).
Si una de las cuatro lo resuelve, NO se pregunta: se aplica y se le avisa en una línea con la fuente (cláusula y página, correo, fecha de la decisión). Solo se pregunta lo que ninguna resuelve, o lo que mueve dinero, es legal/firma, público o irreversible, y la tarjeta dice por qué no lo resolvieron las cuatro. Una pregunta del PO en el chat («quiero X») ya es la decisión: no se le pregunta de nuevo con otra opción recomendada.

## Lecciones que se repiten (PO, 18-12-2026, tarjeta «Sí, todas»; fuente en el repo privado: `travel-puzzle-privado/docs/lecciones.md`)
Antes de cada tarea se leen las lecciones de su área; toda corrección agrega su fila L-### el mismo turno, allá y por PR. Las de proveedores van en `travel-puzzle-privado/proveedores/lecciones-proveedores.md` (LP-###). Este repo es público: aquí no se crea `docs/lecciones.md` (REQ-11717).
- M1 «Listo» solo con evidencia en producción (URL, curl o PR fusionado y desplegado), nunca al decidir ni con el PR abierto.
- M3 Toda petición o promesa entra al libro único (`control/peticiones-vivas.json`) con dueño el mismo turno; ningún hilo se resuelve ni una tarjeta se da por cerrada con algo pendiente adentro.
- M4 Se prueba con respuestas reales del proveedor guardadas como fixture y con más de un proveedor, no solo con fixtures idealizados de uno.
- M7 Antes de publicar se mide memoria, CPU, tamaño de sentencia y lecturas de D1 con volúmenes de producción.
- M8 Ningún correo o acuerdo a proveedor sale sin los pasos del candado (`agente-convenios/candado-proveedor.md`): Consulta Legal desde la v1, Word final abierto y leído antes de adjuntarlo, horario de oficina del proveedor, Mila con copia a Adri y Claudia.
- M9 Al apagar un agente o una tarea programada, su cola se reasigna el mismo turno; nada depende de un agente apagado.
- M10 Una definición se implementa por proveedor o por dominio, nunca como caso del primer proveedor ni copiada de otro contexto (p. ej. referentes) sin revisar sus supuestos.
- M11 Si dos reglas o registros se contradicen, una sola tarjeta a Adri y se corrigen todos los lugares donde vive (CLAUDE.md, memoria, requisitos, libro) el mismo turno.
- M12 Lo que las pruebas no ven lleva alerta o recordatorio: plan y R2 de Cloudflare, tamaño de la base, publicación real en redes, correos a terceros sin respuesta y lo que Adri deja para después.

## Catálogo único (REQ-1605, regla del PO)
- Todo producto publicado de cualquier proveedor sale en el mapa, en /tours, en el buscador y en los filtros, como en GetYourGuide, Civitatis y Viator. Proveedor nuevo = mismo trato; una excepción solo con decisión escrita del PO.

## Con costo primero, también en todo el SEO (REQ-11218, REQ-12200, regla del PO, 23-12-2026)
- En listas, enlaces, guías, artículos, atracciones, actividades, excursiones, datos estructurados y textos para Google e IA (llms.txt, llms-full.txt) van primero las experiencias con costo y los free tours al final. En código, `conCostoPrimero`. En el blog, 1 free tour de cada 10 entradas. Única excepción: el cliente pide un free tour (REQ-11248).

## Definiciones del PO: valen para todos los proveedores (REQ-10709, regla del PO, 15-11-2026)
- Toda definición que dé el PO (taxonomía, etiquetas, nombres, reglas de ficha, cobro, textos) aplica siempre a todos los proveedores, actuales y futuros, aunque la haya dado al revisar uno solo. Se implementa como regla del diccionario o del dominio, no como caso de un proveedor.
- Si al aplicarla se detecta que un proveedor necesita una excepción, no se decide por cuenta propia: se le comenta al PO con el caso concreto y se espera su respuesta.

## Candado de publicación por proveedor (REQ-10623, REQ-10625, REQ-10628; construido en REQ-11436…11439)
- Un proveedor solo se ve, reserva o cobra si tiene alta en `src/proveedores/lib/publicacion.ts` con sus fuentes: para mostrarse, respuesta escrita, permiso de contenido y los datos de Mila (T&C, canales, cancelación, contacto); para reservar y cobrar, además convenio firmado, revisión del abogado y cuenta verificada. Lo que falte solo se salta con una excepción escrita del PO, citada en el registro. Sin alta, el candado lo deja fuera aunque se encienda su bandera o se publiquen sus viajes.
- Textos (REQ-12399, PO, 25-12-2026): ninguna experiencia nueva se publica sin pasar `revisarViaje` (`src/seo/lib/revision-publicacion.ts`: guía de redacción y errores de escritura; en agencias valen «salidas garantizadas» y el descuento de niños escritos en su tarifario); lo ya publicado sigue visible.

## Paquete completo antes de contestar a un proveedor (REQ-12449, regla del PO, 30-12-2026; LP-021, paso 16 del candado)
- Antes de traer al PO cualquier respuesta a un proveedor, sin que lo pida: documentación y API contra el código; Archivo al día; acuerdo con cancelación y pago por reserva (tarjeta, enlace o transferencia) revisado por Consulta Legal; homologación con los demás (pesos con el 3 %, moneda, particularidades y adicionales en ficha, calendario, reserva y «Arma tu viaje»); margen y quién fija el precio; tabla de preguntado, contestado y pendiente; y cada lección aplicable.
- Antes de responder cualquier correo se lee todo (hilo, firmas, adjuntos, condiciones publicadas, preguntas ya contestadas, repeticiones y contradicciones) y se deja evidencia (LP-022, paso 17 del candado; PO, 30-12-2026).
- Vale para todos los agentes (Convenios, Cuarzo, Amatista, Constructora). Todo viaje, calendario o precio nuevo de un proveedor repasa sus adicionales y su cancelación.

## Expediente de proveedor (REQ-10717 y REQ-10718, regla del PO, 15-11-2026)
- Cada proveedor tiene un expediente en el Proyecto de Claude: `proveedores/<slug>-expediente-<fecha>.md`, con las 11 secciones de `proveedores/plantilla-expediente-proveedor.md` (REQ-10690).
- Siempre que una sesión, agente o Mila encuentre información legal, operativa, comercial o de cualquier tipo de un proveedor (cuerpo de un correo, adjunto, enlace compartido, documento o conversación), actualiza el expediente en ese momento, con la fuente y la fecha. Antes de escribirle a un proveedor se lee su expediente, su hilo completo y su documentación, para no preguntar lo que ya respondió.
- Nunca van al expediente ni al repo: claves, tokens y números de cuenta. Netos, comisiones y acuerdos solo en el Proyecto y en almacenamiento privado, nunca en el repo (es público).
- El expediente está para consulta del PO y de Mila. Frente a un cliente, Mila solo comparte lo que le corresponde al cliente (cómo se reserva, cancelación y cambios, reglas operativas, quién opera); nunca netos, comisiones, cuentas de pago, contactos internos, acuerdos ni pendientes.

## Blindaje de publicación (obligatorio; ISO/IEC/IEEE 29119, ISO/IEC 27001 A.8.32, ISO/IEC 20000-1 8.5)

Nada llega a producción sin evidencia de que el sitio sigue funcionando. Si un paso no se puede cumplir, se dice "NO PUBLICAR" y por qué; nunca se simula.

**Antes de pedir el merge (en el PR):**
1. Pruebas unitarias completas en verde (`npx vitest run`) y build de producción en verde (el mismo comando que usa el deploy).
2. Prueba de humo con navegador real (Playwright) contra el build de producción, a 390 y 1366 px: cada página clave del proyecto (lista en `tests/smoke/pages.json` o equivalente) responde 200, no muestra "Application error" ni la pantalla de error, y no lanza excepciones en consola (`pageerror`).
3. Si el cambio depende de datos (base, CMS, API, banderas), la prueba de humo se corre con esos datos y con la bandera ENCENDIDA en un entorno de preview, nunca solo con la bandera apagada.
4. El PR incluye: requisitos (REQ-###) que toca, salida de las pruebas, capturas 390/1366 y plan de regreso (qué revertir si falla).

- PR solo de documentación (PO, 19-12-2026 00:38 UTC, «ok ok»): si el PR solo toca `docs/` y `STATUS.md`, se fusiona con la suite en verde sin esperar el humo del PR. Si toca cualquier otro archivo, el humo sigue siendo obligatorio.

**En el pipeline de deploy (gate automático):**
5. El workflow corre unitarias + build + prueba de humo; si cualquiera falla, no publica. La prueba de humo es obligatoria en la protección de rama.
6. Después de publicar, prueba de humo contra producción. Si falla, se revierte solo (o se avisa al PO para revertir en ese momento) y se abre incidente.

**Diseño que tolera fallos (ISO/IEC 25010):**
7. Cada sección que depende de datos externos va envuelta en un error boundary: si falla, se oculta esa sección y el resto de la página sigue funcionando. La página raíz tiene `global-error`/`error` con mensaje útil, nunca la pantalla en blanco.
8. Datos de base o API se validan (Zod o similar) antes de llegar al cliente; un registro malo se descarta y se registra, no tumba la página.

**Cambios que encienden algo (banderas, variables, DNS, migraciones):**
9. Un cambio a la vez, en su propio PR; nunca dos deploys seguidos sin prueba de humo entre ellos.
10. Encender una bandera = mismo protocolo que código: preview con la bandera encendida, prueba de humo verde, OK del PO.

**Incidentes (ISO/IEC 20000-1, ISO 9001 10.2):**
11. Primero contener (revertir), luego diagnosticar (reproducir con el error exacto y el stack, bisect, 5 porqués), luego corregir con test rojo → verde que reproduzca la falla, y verificar en producción. Registro en `docs/incidentes/INC-###.md` con causa raíz y por qué ningún test lo detectó.
- En este repo: prueba de humo `npx tsx src/scripts/smoke.ts <url>` (páginas en `tests/smoke/pages.json`); requisitos en `docs/requisitos.md`; incidentes en `docs/incidentes/`.
- Render determinista: un componente de cliente no formatea con `Intl`/`toLocale*` sin idioma fijo ni usa `Date.now()`/`Math.random()` al pintar; lo que dependa del idioma se calcula en el servidor (INC-001).

## Congelamiento de folios nuevos: LEVANTADO (REQ-11678)
El PO lo levantó el 18-12-2026 a las 01:21 UTC («todo trabájalo de una vez») y lo confirmó el 19-12-2026: «en este momento elimino el congelamiento de folios. Activa todo lo que ste pendiete por este moltivo». Desde entonces se aparta folio con `folio.ts apartar` como siempre, y lo que quedó «para el 21-12» se folió en REQ-11678 a REQ-11683. Las reglas de abajo quedan solo como historia (decisión del 15-12-2026 16:33 CDMX: «si hazlo»).
- Hasta el 20-12-2026 inclusive, ninguna sesión, agente, constructora ni tarea diaria aparta folios REQ nuevos (`folio.ts apartar`) ni agrega filas nuevas a `docs/requisitos.md`, salvo un incidente en producción (con su `docs/incidentes/INC-###.md`).
- El esfuerzo va a cerrar los folios abiertos con evidencia verificada (prueba verde corrida en la sesión, humo o corrida citada), con las reglas de CUMPLIDO y la guarda REQ-3530. Frente #1293.
- Lo que una auditoría o una corrida encuentre en esos días se anota como hallazgo en el folio abierto que lo cubre (o en el issue del frente) y se folia a partir del lunes 21-12-2026.
- Las tareas que publican contenido (blog, guías, redes) siguen con los folios que ya usan; no abren folios nuevos.

## Sesiones en paralelo (REQ-1587; obligatorio para toda sesión, agente y trigger)
Hay varias sesiones trabajando a la vez. Antes de empezar cualquier frente (código, documento, acuerdo o correo), el paso 0:
1. **Migraciones:** nunca «el último + 1»: `npx tsx src/scripts/folio.ts migracion` da el siguiente número libre (INC-014); el PR falla si se repite.
1. **Frente:** `npx tsx src/scripts/frente.ts buscar "<tema>"`. Si ya hay un issue `en-curso` de ese tema, te sumas a ese frente (y a su rama); no abres otro. Si no hay, `frente.ts abrir "<tema>"`. Al terminar, `frente.ts cerrar <n>`. En la nube de Claude, antepón `NODE_USE_ENV_PROXY=1` (el `fetch` de Node no usa el proxy solo).
2. **Folios:** nunca tomes «el último + 1» de tu copia. Aparta con `npx tsx src/scripts/folio.ts apartar <n>` y usa solo los que imprime. El PR corre `folio.ts revisar` y falla si un folio choca con main o no está apartado (desde REQ-1588).
3. **Correos:** antes de crear un borrador en Gmail, revisa los borradores que ya hay para ese proveedor. Debe quedar un solo borrador vigente: creas el nuevo, borras el anterior (solo borradores, nunca enviados) y anotas el ID del borrador vigente en el issue del frente (`frente.ts nota <n> "Borrador vigente: r-…"`).
4. **Proyecto de Claude:** revisa también los documentos del proyecto (p. ej. `legal/`) antes de redactar uno nuevo del mismo tema.

## Protocolo de trazabilidad (ISO/IEC/IEEE 29148, obligatorio también para agentes externos)
1. Toda petición del PO (código, bandera, definición, validación o tarea a mano) recibe folio REQ-### en `docs/requisitos.md` antes del código: petición literal, criterio Dado/Cuando/Entonces, tipo, responsable y estado.
2. Tests primero (rojo → verde), con el ID en el nombre (`it('REQ-014: …')`) y `// REQ-014` en la función que lo implementa.
3. Matriz `| ID | Requisito | Origen | Archivo(s) | Test | Estado |` en `STATUS.md`, en el mismo commit que el código.
4. Prohibido marcar CUMPLIDO sin test verde corrido en la sesión, usar `.skip`, debilitar tests, mocks que oculten la lógica o dejar fachadas.
5. Al cerrar: lista de REQ con estado, salida de `npx vitest run -t "REQ-"` y cruce con `grep -r "REQ-" src tests` (huérfanos).
6. Cambio de alcance: el REQ viejo queda REEMPLAZADO y se crea uno nuevo que lo cite.
7. «AUDITA»: correr el punto 5 completo con salida íntegra. «PENDIENTES»: tablero desde `docs/requisitos.md`.
8. Código anterior al protocolo: modo retroactivo (REQ RETRO, SIN VERIFICAR, tests de caracterización sin cambiar lógica).

## Protocolo de trazabilidad: detalle de tipos y estados (ISO/IEC/IEEE 29148)
1. Toda petición, decisión, bandera, validación o tarea a mano del PO recibe un REQ-### en `docs/requisitos.md` antes del código, con petición literal, origen (NUEVO/RETRO), tipo (CÓDIGO, BANDERA, DEFINICIÓN, VALIDACIÓN, TAREA-PO, DATOS), responsable, criterio Dado/Cuando/Entonces y estado (PENDIENTE, EN CURSO, CUMPLIDO, SIN VERIFICAR, NO CUMPLIDO, BLOQUEADO, REEMPLAZADO). Si es ambigua, se pregunta.
2. Tests primero; cada test con el ID en el nombre (`it('REQ-014: …')`) y `// REQ-014` en la función que lo implementa.
3. Matriz ID | Requisito | Origen | Archivo(s) | Test | Estado en STATUS.md, en el mismo commit que el código.
4. Prohibido: CUMPLIDO sin test verde corrido en la sesión, `.skip`, tests debilitados, mocks que oculten la lógica, fachadas.
5. Cierre: lista de REQ con estado, `npx vitest run -t "REQ-"`, cruce con `grep -r "REQ-" src` (huérfanos) y lo no cumplido.
6. Cambio de alcance: el REQ viejo queda REEMPLAZADO y se crea uno nuevo que lo cite.
7. PENDIENTES: banderas apagadas, sin iniciar, a medias, validaciones, definiciones y tareas del PO, una por una. AUDITA: el punto 5 completo, sin recortar.
8. Lo anterior al protocolo entra como RETRO y SIN VERIFICAR hasta tener su test de caracterización.
