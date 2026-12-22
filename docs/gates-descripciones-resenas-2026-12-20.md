# Gate REQ-11688: descripciones de tours con reseñas de clientes

Estado: FIRMADO por el PO con sus respuestas a las decisiones 1, 2 y 3 (Adri, 20-12-2026 18:54-18:56 UTC). Frente #1555.

## 1. Qué pide Adri (literal, 19-12-2026 23:28 UTC)
«reescribir las descripciones de los tours usando los comentarios de las personas que ya fueron en experiencias que vienen de API, y en proveedores externos buscar sus sitios web, páginas de FB o lo que sea que tenga comentarios de clientes para hacer lo mismo».

## 2. Qué existe hoy
- REQ-11519 (CUMPLIDO): solo la descripción corta que lee Google (70-155 caracteres), con las reseñas guardadas de FREETOUR. No toca la descripción larga de la ficha.
- La ficha muestra la descripción del proveedor tal cual (la misma que tienen FREETOUR y otros afiliados: contenido duplicado).

## 3. De dónde sale el texto de cada proveedor (D1 de producción, 20-12-2026)

| Proveedor | Reseñas con texto que ya tenemos | Permiso para usarlas | Qué falta |
|---|---|---|---|
| FREETOUR (8,452 tours) | 135,686 reseñas con texto en 4,293 tours (tabla Review) | Sí: autorización escrita del 7-12-2026 (docs/freetour/autorizaciones.md) | Nada para empezar |
| Tangol (1,404 tours) | Ninguna: su API trae solo calificación y número (10,078 reseñas en total) | No hay permiso para reseñas | Pedir a Tangol sus reseñas o permiso de usar las de su sitio |
| Reseñas propias de Travel Puzzle | 0 publicadas | Son nuestras (con consentimiento del cliente) | Que lleguen reseñas |
| Agencias sin API: Destino Colombia, Exotic Escapes, Extime, Fantástica China, Inca World Perú, Turismo Asiático, Big Bus, Jordan Experience | Ninguna en la base | El permiso actual de cada una es de fotos, no de reseñas | Pedir por correo (Mila, con copia a Adri y Claudia) permiso de usar testimonios de su sitio y Facebook |
| Google, Tripadvisor, Facebook de terceros | — | Sus términos no permiten copiar ni extraer reseñas sin su API o permiso | Solo con API oficial o permiso escrito |

## 4. Reglas del texto (iguales a REQ-11519, más largas)
- Texto propio de Travel Puzzle: nunca 8 palabras seguidas del proveedor ni de una reseña.
- Sin cifras, nombres de guías ni datos que no estén en las fuentes; sin nombres de quienes escribieron la reseña.
- Dice de dónde viene: «Según N reseñas de viajeros».
- Español neutro sin voseo, y los 6 idiomas del sitio.
- Sin fuente con permiso, la ficha sigue con la descripción de siempre.

## 5. Estructura de carpetas (cambia: archivos nuevos)
```
src/seo/lib/descripcion-larga.ts            reglas puras: fuentes, prompt, validación (no copia, longitud)
src/seo/lib/descripcion-larga.test.ts       pruebas REQ-11688
src/seo/descripcion-larga-cron.ts           corrida con Workers AI (mismo patrón que descripciones-cron.ts)
src/seo/descripcion-larga-deps.ts           lecturas y escrituras en D1
src/proveedores/lib/fuentes-resenas.ts      registro por proveedor: fuente, enlace y permiso (fuente escrita o null)
src/proveedores/lib/fuentes-resenas.test.ts
migrations/00NN_tour_descripcion_larga.sql  tabla nueva TourDescripcionLarga (tourId, idioma, texto, huella, fecha)
```
La ficha lee la tabla nueva; si no hay texto, pinta la descripción de siempre.

## 6. Prueba unitaria mínima
`npx vitest run src/seo/lib/descripcion-larga.test.ts` con:
- REQ-11688: rechaza un texto que copia 8 palabras seguidas del proveedor o de una reseña.
- REQ-11688: sin permiso en fuentes-resenas.ts, no lee la fuente externa.
- REQ-11688: sin reseñas, la ficha conserva la descripción del proveedor.

## 7. Bandera y olas
- Palabra «descripciones-largas» en LOCALE_URLS_ENABLED, apagada al publicar.
- Ola 1: FREETOUR con sus reseñas guardadas (hay permiso). Medir costo de IA con 50 tours antes de correr los 4,293.
- Ola 2: reseñas propias.
- Ola 3: fuentes externas de cada proveedor, una por una, solo con permiso escrito en su expediente.

## 8. /goal
Meta: 4,293 fichas de FREETOUR con descripción propia en español (ola 1); 0 textos con 8 palabras copiadas. Evidencia: conteo en D1 y salida de las pruebas. Tope: 1 PR por ola.

## 9. Decisiones del PO (una por una)
1. Dónde se muestra el texto nuevo en la ficha. **DECIDIDO (Adri, 20-12-2026 18:54 UTC): «Reemplazar la del proveedor».** El texto propio ocupa la sección «Descripción»; el del proveedor queda guardado en la base para regresar si hace falta.
2. Si se pide permiso a Tangol y a las agencias (correo de Mila) para usar sus testimonios. **DECIDIDO (Adri, 20-12-2026 18:55 UTC): «1», pedir a todos.** Mila escribe desde comercial@ a Tangol y a las 8 agencias (que manden sus reseñas o autoricen usar las de su sitio y Facebook), con los pasos del candado de proveedor; Adri ve los borradores antes de que salgan.
3. Si se usa alguna plataforma de terceros con su API oficial (por ejemplo, Google). **DECIDIDO (Adri, 20-12-2026 18:56 UTC): «1», no por ahora.** Solo FREETOUR, reseñas propias y lo que autoricen los proveedores.

## 10. Ampliación del PO (22-12-2026 04:04 UTC, REQ-11744)
Adri: leer foros y reseñas solo para saber qué destacan los viajeros; no se cita nada textual, así que no hace falta permiso. Los textos se escriben a mano y viven en `src/ficha/lib/descripciones-propias.ts` (sin migración ni cron). No dicen «Según N reseñas».
