# Gates firmados — auditoría completa 4-12-2026 (frente #888)

Firmados por el PO el 4-12-2026 entre 13:58 y 14:20 CDMX, uno por uno y con opción múltiple. Pedido de origen: «punto por punto dime qué necesita OK, definición; hay que atender toda esta auditoría».

| # | Tema | Decisión literal del PO | REQ |
|---|---|---|---|
| 1 | Cómo avanzar la Fase 2 | «Autopilot + OK visual (Recomendado)»: cada ola se fusiona sola con suite, `tsc`, build y humo 390/1366 en verde y aviso con evidencia; si hay cambio visible, antes/después y OK visual del PO antes del merge | REQ-11001…11064 |
| 2 | Logo animado del menú (183 KB) | «Animado más ligero» | REQ-11060 (reemplaza 11011) |
| 3 | Chips «Tour» / «Visita guiada» | Sin decisión: falso hallazgo, son formatos distintos firmados en REQ-1250. Queda solo la foto de reemplazo | REQ-11061 (reemplaza 11036) |
| 4 | Título de ciudad sin free tours | «Qué hacer en {ciudad} (Recomendado)»: «Qué hacer en El Calafate: tours y excursiones \| Travel Puzzle» | REQ-11015 |
| 5 | /la-primera-pieza sin permiso de FREETOUR | «dame opciones para posicionar en caso de que freetour no dé permiso. Para empezar a hacerlo ya y si dan permiso pues mejor» → «Página editorial propia» + «Hubs por ciudad» | REQ-11062, REQ-11063 (reemplazan 11038) |
| 6 | URL única de viajes de agencia | «/destinos/… (Recomendado)» | REQ-11034 |
| 7 | Respuesta de soporte de FREETOUR (2-12) | «Que Ignacio confirme todo» | REQ-11064 (reemplaza 11018) |
| 8 | 160 REQ CUMPLIDO sin test | «Reclasificar + test (Recomendado)» | REQ-11008 |
| 9 | Versiones mayores | «Menores ya, mayores aparte (Recomendado)» | REQ-11045 |
| 10 | Caché global en KV | «Plan ya, ejecutar tras ola 1 (Recomendado)» | REQ-11002, REQ-11047 |
| 11 | Pasos del panel de Cloudflare (Tangol en Transformations, Rate Limiting, Turnstile) | «Yo con tu Chrome (Recomendado)» | REQ-11010, REQ-11005 |
| 12 | Secretos y variables | «Yo con tu Chrome»: lo automático lo genera el workflow; los valores que solo tiene el PO los carga el agente desde su Chrome, sin escribirlos en el chat ni en el repo | REQ-11019, 11021, 11024, 11039 |
| 13 | Pasarela de cPanel | «Yo con tu Chrome (Recomendado)», con reserva de prueba que se cancela | REQ-11058 |
| 14 | Correo verificado (FREETOUR desde enero) | «opción 3 de una vez hagámoslo para todos los proveedores creo que ya estaba avanzado el tema de crear cuenta chécalo» → cuenta obligatoria para reservar en línea con cualquier proveedor (cuentas ya en producción) | REQ-11075 |

Orden de ejecución resultante: ola 1 (seguridad + REQ-11075) → plan de KV para firma → ola 7 (caché KV) → olas 2, 3, 4, 5, 6, 8. Los pasos con Chrome se hacen cuando el PO encienda el conector, y al terminar se le recuerda apagarlo.
