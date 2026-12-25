# Autorizaciones escritas de FREETOUR

Este documento es el registro de lo que FREETOUR.com ha autorizado **por escrito** a Travel Puzzle (REQ-070). Cada entrada se agrega con su fecha y nunca se borra. Si algo cambia, se agrega una entrada nueva que haga referencia a la anterior.

Este registro es la fuente número 2 de la skill `cumplimiento-freetour`. Lo que no esté aquí sigue el veredicto de la tabla de `docs/plan-primera-pieza.md` (sección 2): lo prohibido o ambiguo queda tras una bandera apagada.

| Fecha | Quién (correo) | Pregunta o tema | Respuesta literal (extracto) | Qué habilita | Bandera o REQ |
|---|---|---|---|---|---|
| 2024-07-05 | Ignacio Merino (i.merino@freetour.com) | Redes sociales | Se puede decir que hay free tours y anunciar la alianza etiquetando a FREETOUR | Publicaciones en redes sobre la alianza | — |
| 2025-04-09 | Ignacio Merino | Partners con varias ofertas | Da como referencia a partners que mezclan ofertas (Hellotickets, planificadores con IA) | Mostrar otros proveedores en el sitio y el carrito | Cumplimiento I |
| 2026-11-04 | Soporte FREETOUR | Correos de FREETOUR a clientes de Modo 2 | Se desactivan los correos propios de FREETOUR | Travel Puzzle envía todos los correos | REQ-080 (validar en cada release) |
| 2026-12-02 | Soporte FREETOUR, Elias Hormazabal (support@freetour.com; mensaje `1a2370139e745940`) | Las 7 preguntas del correo del 25-11 a Ignacio | «1-2-3-4: Si, por supuesto, el usuario/el trafico es vuestro […] 5- Confirmado […] 7- No es necesario» · no firman contratos · retiro mínimo 30 € SEPA / 200 € no SEPA por banco / 30 € por PayPal · desde enero, reservas afiliadas solo con email verificado | Respuesta de soporte, **no** de Partnerships. Decisión del PO (4-12-2026, «Que Ignacio confirme todo»): no habilita nada hasta que Ignacio Merino lo confirme por escrito; `FREETOUR_CHATBOT_ENABLED` y `FREETOUR_POSTTOUR_PROMO_ENABLED` siguen en false | REQ-11064, REQ-11075 |
| 2026-12-07 | Soporte FREETOUR, Elias Hormazabal (support@freetour.com; mensaje `1a2504d2a6d4f927`, hilo `1a171396518c659d`) | Los 2 últimos puntos del correo del 7-12: (1) títulos, descripciones, fotos y reseñas en páginas que Google indexa, con duración, idioma y punto de encuentro en datos estructurados; (2) mencionar «FREETOUR.com» y usar su logo | «Si, no hay conflicto en ninguno de los puntos mencionados, sobre todo el segundo punto, incluso mejor para nosotros que exista alguna mencion de nuestra marca.» · correo verificado desde enero 2027, ideal antes de marzo | Indexar las fichas con datos estructurados. Decisión del PO (10-12-2026 18:55 CDMX, tarjeta): «Sí, como los referentes». La marca sigue sin mencionarse en el sitio por regla del PO (solo «Operado por») | REQ-11197 |
| 2026-12-10 | Decisión del PO (Adrián Rodvar, tarjeta del hilo «Poner a Mila a atender al cien», 14:58 CDMX) | ¿Abrir los tours de FREETOUR a Mila con el «Sí» de soporte del 2-12-2026, sin esperar a Ignacio? | «Sí, con el sí de soporte» | Mila ofrece y busca tours de FREETOUR por WhatsApp (catálogo del agente); la promoción post-tour sigue apagada | `FREETOUR_CHATBOT_ENABLED` = "true", REQ-11179, REQ-11205 |
| 2026-12-23 | Decisión del PO (Adrián Rodvar, 06:03 y 06:04 UTC, hilo «Terminar el SEO pendiente») | ¿Publicar la guía de free tours y los 36 temas del blog con el «5- Confirmado» de soporte del 2-12-2026, sin esperar a Ignacio? | «pero ya confirmaron que sí, ¿no?» · «ok ok» | Guía `/blog/free-tours` y entradas de free tour (1 de cada 10), como tipo de viaje, sin nombrar la marca ni decir «gratis» y con costo primero | `FREE_TOUR_POSTS_B1` = `true`, REQ-12050, REQ-12100 |

## Pendientes (preguntas enviadas o por enviar)

| # | Pregunta | Enviada | Respuesta |
|---|---|---|---|
| 1 | ¿El §7.2 aplica a partners API en Modo 2 para correos y WhatsApp a sus propios clientes? | 25-11-2026 (a imerino@) | Soporte 2-12-2026: «Sí» (falta Ignacio, REQ-11064) |
| 2 | ¿WhatsApp cuenta como SMS o como app móvil? | 25-11-2026 (a imerino@) | Soporte 2-12-2026: «Sí» a WhatsApp (falta Ignacio) |
| 3 | ¿Podemos promover tours de FREETOUR por correo o WhatsApp después del tour? | 25-11-2026 (a imerino@) | Soporte 2-12-2026: «Sí» (falta Ignacio) |
| 4 | ¿Qué consideran «tráfico incentivado» y «marketing demasiado agresivo»? ¿Podemos dar recompensas propias? | — | — |
| 5 | ¿Podemos usar títulos, descripciones, fotos y reseñas en páginas indexables y presentarlas bajo la colección «La Primera Pieza»? | 7-12-2026 (a support@) | Soporte 7-12-2026: «Si, no hay conflicto» (REQ-11197) |
| 6 | ¿Podemos mencionar «FREETOUR.com» en el sitio y usar su logo? | 7-12-2026 (a support@) | Soporte 7-12-2026: sí, «incluso mejor para nosotros» (el PO mantiene no mencionarla) |
| 7 | ¿Travel Puzzle está aprobado para promover free tours (§7.1)? | 25-11-2026 (a imerino@) | Soporte 2-12-2026: «5- Confirmado» (el PO decidió no esperar a Ignacio, 23-12-2026) |
| 8 | ¿Un chatbot (Mila) puede reservar tours de FREETOUR por WhatsApp? | 25-11-2026 (a imerino@) | Soporte 2-12-2026: «Sí» al asistente (falta Ignacio) |
| 9 | ¿Existe un acuerdo individual o DPA para partners API? ¿Cuál es el mínimo de retiro vigente (30 € o 15 €)? | 25-11-2026 (a imerino@) | Soporte 2-12-2026: sin contrato ni DPA; mínimo 30 € SEPA / 200 € no SEPA / 30 € PayPal |
