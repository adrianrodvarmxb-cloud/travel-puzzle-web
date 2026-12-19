# Banderas de wrangler.jsonc antes de consolidarlas en FLAGS (19-12-2026)

Respaldo literal de las líneas y comentarios que salieron de `vars` (REQ-11662/11663). Regreso: volver a pegar cada línea en `vars`; una variable suelta manda sobre `FLAGS`.

```jsonc
    // Interruptor de reservas reales. "true" solo con OK, después de probar en producción.
    "BOOKINGS_ENABLED": "true",
    // Correos de confirmación (Resend). "true" solo con OK; la llave va como secreto RESEND_API_KEY.
    "EMAILS_ENABLED": "true",
    // REQ-1291: Mila administra proveedores (docs/gates-proveedores-mila-2026-11.md). Se prende con OK del PO tras aprobar las plantillas.
    "PROVEEDORES_MILA_ON": "true",
    // REQ-10693 (PO 15-11): bandeja de borradores programados a proveedores (/admin/borradores; migración 0034). Apagada, Mila no
    // manda ningún correo a proveedores (nunca directo). "true" solo con la 0034 aplicada, preview, humo y OK del PO.
    // REQ-10762 (PO, 17-11-2026: «que sean b solo 3 envios y despues ya se activa»): bandeja encendida en modo manual: Mila deja
    // los borradores en /admin/borradores y avisa al PO; nada sale hasta que él pulse «Enviar ya». Tras 3 envíos manuales,
    // la constructora pasa MODO a "auto" en su PR (salen solos a su hora si nadie los cancela). Regreso: ON = "false".
    "PROVEEDORES_BORRADORES_ON": "true",
    "PROVEEDORES_BORRADORES_MODO": "manual",
    // Correo post-tour pidiendo reseña: se enciende cuando exista la página de reseñas.
    "REVIEW_EMAILS_ENABLED": "true",
    // Tours de pago en recomendaciones (60 % pago / 40 % free): se enciende cuando el pago en línea esté activo.
    "PAID_TOURS_ENABLED": "true",
    // Modificar reserva en línea (/reserva/[token]/modificar): "true" cuando Freetour dé el permiso de editar.
    "EDIT_ENABLED": "true",
    // Viajes propios y de agencias en el sitio público (ficha /viajes, /tours, carrusel del home). "true" con OK del PO.
    "OWN_TOURS_ENABLED": "true",
    // REQ-1552: API de Tangol (ola 1, solo lectura en src/tangol). El sitio va por la pasarela (/tangol), que sale por
    // la IP registrada; TANGOL_EMAIL y TANGOL_CLAVE viven en cPanel (REQ-1553). "true" con preview, humo y OK del PO.
    // REQ-3506: encendida = el gate C (REQ-3311) deja ver los tours de Tangol. Regreso: volver a "false" (no toca datos).
    "TANGOL_ENABLED": "true",
    // REQ-11172 (plan REQ-3403): entradas a partidos de Tangol (proveedor `tangol-partidos`), un tipo más en /tours, mapa,
    // buscador y filtros. "true" solo con preview con datos, humo 390/1366 y OK visual del PO. Regreso: "false" (no toca datos).
    "TANGOL_PARTIDOS_ENABLED": "true",
    // REQ-3324, REQ-3329: Big Bus por la API Ventrata OCTO (src/octo). Llama directo (sin IP registrada); la llave va
    // como secreto BIGBUS_OCTO_API_KEY. "true" en preview con la llave de prueba, humo y OK del PO; "live" tras certificar.
    "BIGBUS_OCTO_ENABLED": "false",
    // REQ-3469: calendario de fechas y precios por día en la ficha (cualquier proveedor). Apagado: la ficha
    // se ve como hoy. "true" solo con preview, prueba de humo con la bandera encendida y OK del PO.
    "PROVIDER_CALENDAR_ENABLED": "false",
    // REQ-10863 (frente 4, plan REQ-3454 G1–G5 = A): calendario con precio por día en la ficha de los viajes de proveedores de PDF
    // (temporada + recargos, días de salida, «por confirmar», vigencia), desde los datos ya cargados del viaje; sin llamadas externas.
    // Apagada, la ficha se ve como hoy. "true" sola, en su PR, con humo en preview con la bandera encendida (autorización global
    // REQ-10743). Regreso: "false" (no toca datos).
    "TRIP_CALENDAR_ENABLED": "true", // encendida 23-11-2026 (constructora Fable, REQ-10863): humo del PR en preview con la bandera encendida y revisión visual 390/1366
    // Ficha única, ola 4 «Geografía» (REQ-10737; decisiones 27, 28 y 30 del PO, 14 nov 2026). Requieren la migración 0035
    // (City.lat/lng, REQ-10734) aplicada y llena (REQ-10740). CITY_PIN_FALLBACK_ENABLED: en /tours y Destinos, una
    // experiencia sin punto exacto usa las coordenadas de su ciudad como pin. ZONE_MAP_ENABLED: la ficha sin punto exacto
    // pinta un círculo de «Zona aproximada» sin «Cómo llegar». Apagadas, nada cambia. "true" solas, cada una en su PR,
    // con preview, humo a 390/1366 y revisión visual (autopilot, opción C en #556). Regreso: "false" (no toca datos).
    // REQ-10728 / REQ-10733 (ficha única, ola 3; firmas del PO por proveedor el 16-11-2026): etiquetas «incluido» con cantidad
    // en la ficha del viaje. "true" con humo en preview y producción. Regreso: "false" (no toca datos).
    "INCLUIDO_ETIQUETAS_ENABLED": "true",
    "CITY_PIN_FALLBACK_ENABLED": "true", // encendida 17-11-2026 (constructora, REQ-10737): 0035 aplicada y 1,044 ciudades con coordenadas (REQ-10740); humo en preview con la bandera encendida en el PR
    "ZONE_MAP_ENABLED": "true", // encendida 17-11-2026 (constructora, REQ-10737): «Zona aproximada» conectada a la ficha (REQ-10736); humo en preview con la bandera encendida en el PR
    // Ficha única, ola 5 «Cercanía y transporte» (REQ-10751; decisión 29 del PO, REQ-10607, reemplaza REQ-005). «Cerca» único
    // (ciudad → país → distancia, `src/geo/lib/near.ts`) para la franja de transporte de toda ficha, el carrusel y los correos.
    // Apagada, cada superficie sigue con su regla de hoy (`pickByPlace`, `nearbyExperiences`). "true" sola, en su PR, con
    // preview, humo a 390/1366 y revisión visual (autorización global REQ-10743). Regreso: "false" (no toca datos).
    "NEARBY_UNIFIED_ENABLED": "true", // encendida 17-11-2026 (constructora, REQ-10751/REQ-10752): franja de transporte por ciudad → país → distancia; humo en preview con la bandera encendida en el PR
    // REQ-10753 (decisión 29, firma REQ-10764): tarjeta de traslado con Kiwitaxi bajo la franja, nunca en FREETOUR. "true" con humo verde.
    "FICHA_TRANSFER_CARD_ENABLED": "true", // encendida 17-11-2026 (constructora, REQ-10753/REQ-10764): tarjeta de Kiwitaxi bajo la franja, nunca en FREETOUR; humo en preview con la bandera encendida en el PR
    // Ficha única, ola 7 «Plantilla» (plan REQ-10579 §7; REQ-10858/REQ-10859). Plantilla de 21 bloques + panel desde el modelo
    // común, un proveedor por bandera: "false" = la ficha de hoy; "preview" = la plantilla nueva solo en versiones sin tráfico
    // (*.workers.dev, localhost: humo del PR y revisión visual del PO), producción como hoy; "true" = en producción.
    // Regreso: "false" (no toca datos). FREETOUR solo tras la revisión de cumplimiento; viajes y Big Bus después de Tangol.
    "FICHA_UNICA_TANGOL_ENABLED": "true", // 4-12-2026 (sesión viva Fable, REQ-10999; orden B del PO tras D1–D5 corregidos: #882, #883): plantilla única en producción para Tangol. Antes "preview" (22-11-2026, REQ-10859). Regreso: "preview"
    "FICHA_UNICA_FREETOUR_ENABLED": "true", // 5-12-2026 (sesión viva, REQ-11103; PO: «enciende FREETOUR»): plantilla única de FREETOUR en producción tras la comparación y la revisión de cumplimiento (#898, REQ-11078…11080). Promoción sigue apagada (FREETOUR_POSTTOUR_PROMO_ENABLED, FREETOUR_CHATBOT_ENABLED). Antes "preview" (REQ-11078). Regreso: "preview"
    "FICHA_UNICA_TRIP_ENABLED": "true", // 4-12-2026 (constructora Fable, REQ-11000; firma 2 del PO REQ-10983 y orden B, tras Tangol REQ-10999): viajes de agencia y Big Bus con la plantilla única en producción. Antes "preview" (24-11-2026, REQ-10870). Regreso: "preview"
    // Ficha única, ola 8 «Paso de reserva único» (plan §7; decisión 7 = B REQ-10586; REQ-10635; firmas REQ-10766 y REQ-10775;
    // código REQ-10952). "false" = el flujo de hoy, control por control; "preview" = el flujo único solo en versiones sin
    // tráfico; "true" = en producción. Todo lo que no es de FREETOUR sigue los pasos de FREETOUR y cobra con nuestro Stripe;
    // FREETOUR no cambia. El encendido toca cobros: se le pide al PO aparte, uno por uno, con una compra de prueba en Stripe
    // (REQ-10766). Regreso: "false" (no toca datos).
    "BOOKING_FLOW_UNICO_ENABLED": "true", // 12-12-2026 (REQ-11328, orden del PO del 12-12 00:43 CDMX «pagos reales todas las experiencias de Tangol»): paso de reserva único y pago en línea de Tangol en producción (botón «Reservar» REQ-11326, reserva real REQ-11320, voucher REQ-11325). Antes "preview" (28-11, REQ-10959). Regreso: "preview" (no toca datos; las reservas hechas siguen vivas)
    // Ficha única, ola 9 «Moneda del visitante» (plan §7; decisión 32 REQ-10610; fuente REQ-10767; REQ-10874). El HTML de la
    // ficha lo guarda el borde 5 min para todos (REQ-3318), así que el panel se pinta en la moneda del proveedor y, con
    // esta bandera en "true", el navegador pide su precio a `/api/precio-local` (país por `cf-ipcountry`, Banxico +
    // Frankfurter/BCE). Solo lo lee la plantilla única (FICHA_UNICA_*). Regreso: "false" (vuelve la moneda del proveedor; no toca datos).
    "LOCAL_CURRENCY_ENABLED": "true", // encendida 25-11-2026 (constructora Fable, REQ-10875): humo en preview con la bandera encendida; solo la lee la plantilla única (preview)
    // REQ-10882 (ola 12, 26-11-2026, constructora Fable): adicionales del proveedor a precio final en el bloque 12 de la
    // plantilla única (REQ-10636; el traslado de Tangol sale de sus opciones con y sin traslado). Entra apagada: las
    // opciones de Tangol aún no traen tarifa pública ni dato de traslado (eso lo guarda el sync en el PR 2 de la ola).
    // Regreso: "false" (no toca datos).
    // REQ-11180 (10-12-2026, hilo «Cruzar adicionales de 7 proveedores», ola 12): se enciende tras cargar en producción los
    // adicionales de los 7 proveedores de carga manual (REQ-11171: 6 archivos, 101 viajes, 0 diferencias) con obligatorio,
    // condición, «A consultar» y «Desde» (REQ-10913, REQ-11169). Tangol sigue sin traslado como adicional hasta que el sync
    // guarde su tarifa (sin precio no sale nada). Solo con el OK visual del PO. Regreso: "false" (no toca datos).
    // REQ-11226 (11-12-2026, hilo «Enriquecer calendario y Arma tu viaje con adicionales»; REQ-10936). Sin variable nueva:
    // el Worker llegó al tope de 128 variables de texto de Cloudflare (error 10055 en el humo de #1085). Valores:
    // "true" = solo la ficha (como hasta hoy); "panel-preview" = además, en *.workers.dev, el panel con adicionales
    // elegibles, el puntito del calendario y Arma tu viaje tras la solicitud; "panel" = eso mismo en producción. Con
    // "panel", lo elegido con precio suma al estimado Y A LA RETENCIÓN EN TARJETA: solo con el OK del PO.
    // Regreso del panel: "true" (la ficha sigue igual; no toca datos).
    "FICHA_ADDONS_ENABLED": "panel", // 11-12-2026 (REQ-11226; PO en la tarjeta del hilo, 13:43 CDMX: «Fusionar y encender en real»): panel, puntito y Arma tu viaje en producción; la retención incluye los adicionales elegidos. Antes "panel-preview". Regreso: "true"
    // REQ-10889 (26-11-2026, constructora Fable; decisión del PO REQ-10888 «Solo las del proveedor»): el bloque 21 de un viaje
    // de agencia muestra solo las garantías del proveedor (de su expediente) en vez del §L «circuito» con PROFECO.
    // Encendida el 1-12-2026 (REQ-10968, orden del PO: garantías sin Contrato de Adhesión, «publícalo ya»; el PO revisa el
    // texto ya publicado). Solo la lee la plantilla única (en viajes, hoy "preview"). Regreso: "false" (no toca datos).
    "FICHA_PROVIDER_GUARANTEES_ENABLED": "true",
    // Bloque 17 «Mila» y ayuda del panel con Mila (decisiones 40/42, REQ-10840/REQ-10856): solo lo lee la plantilla única; nunca en FREETOUR.
    "FICHA_MILA_ENABLED": "true",
    // Botón «Agregar a mi viaje» (decisión 23): lo lee la plantilla única; "true" solo con el carrito en servidor (ola 10, REQ-10602).
    "CART_ADD_ENABLED": "mila-preview", // 13-12-2026 (REQ-11429): "mila-preview" = carrito en producción igual que "true" y el botón «Revisar mi viaje con Mila» y /api/agente/carrito solo en versiones sin tráfico (OK visual del PO); "mila" = encendido para Mila. Antes: 12-12-2026 (REQ-11163; PO en la tarjeta del hilo, 22:15 CDMX 11-12: «Sí, fusionar y encender»): «Agregar a mi viaje» y «Tu viaje por día» en producción. Antes "preview". Regreso: "preview"
    // Transporte (tipo M, p. ej. Big Bus bajo solicitud). Regreso: "false" (los viajes siguen en D1, solo se ocultan).
    "TRANSPORT_ENABLED": "true",
    // Lectura escalonada de salidas de Freetour (idiomas y fechas, REQ-049). "true" después de la migración 0012 y con OK.
    "DEPARTURES_SYNC_ENABLED": "true",
    // Mostrar filtros de idioma del guía y fecha (REQ-061). "true" cuando la lectura de salidas cubra el catálogo, con OK.
    "DEPARTURE_FILTERS_ENABLED": "true",
    // Buscador con relevancia (FTS5, REQ-048). "true" con vista previa y OK del PO, después de la migración 0011.
    "SEARCH_V2_ENABLED": "true",
    // Buscador tolerante a erratas y alias curados (REQ-280…285). Requiere SEARCH_V2_ENABLED. "true" solo con preview
    // con la bandera encendida, prueba de humo y OK del PO, en su propio PR. Regreso: "false".
    "SEARCH_FUZZY_ENABLED": "true",
    // Autocompletado agrupado y cero resultados con salida (REQ-290…294). "true" solo con preview con la bandera
    // encendida, prueba de humo y OK del PO, en su propio PR. Regreso: "false" (el buscador de siempre).
    "SEARCH_SUGGEST_ENABLED": "true",
    // Analítica anónima del buscador agregada por día (REQ-340…344). "true" solo después de que el PO aplique la migración
    // migrations/0019_search_log_daily.sql (después de la 0017) y del aviso de privacidad, con su OK.
    "SEARCH_LOG_ENABLED": "false",
    // Raíz (plurales y género, Snowball) y sinónimos en el índice FTS (REQ-360…366). "true" solo DESPUÉS de aplicar la
    // migración migrations/0025_tour_search_stem.sql (REQ-1517), aplicada antes; con preview, humo y OK del PO.
    "SEARCH_STEM_ENABLED": "true",
    // REQ-1357: sinónimos del diccionario de taxonomía y términos fusionados (legado) en el buscador. Solo se usan con
    // SEARCH_STEM_ENABLED. "true" con preview, humo y OK del PO.
    "SEARCH_TAXONOMY_SYNONYMS_ENABLED": "true",
    // Sync blindado de FREETOUR (Ola 1, REQ-071…078): staging, barrera del 20 %, hash, missing → removed, log y alerta de 26 h.
    // "true" solo después de aplicar la migración 0014 y con OK del PO. Apagado = sync de hoy, sin cambios.
    "SYNC_GUARD_ENABLED": "true",
    // Retención en tarjeta con Stripe al solicitar (REQ-059). "true" solo cuando el cobro diferido exista en producción.
    "STRIPE_HOLD_ENABLED": "true", // 5-12-2026 (constructora Fable, REQ-11129; PO en vivo: «hazlo ya todo en real y prende», llaves y webhook reales cargados en Cloudflare): retención en tarjeta en producción. Regreso: "false"
    // Ola 8, PR 4c (REQ-10566): tras el aviso «held» de una reserva de Tangol, MakeBooking por la pasarela y captura o liberación (REQ-10565). "false" = el equipo reserva a mano (hoy).
    "TANGOL_RESERVA_AUTO_ENABLED": "true", // REQ-11314 (PO, 12-12-2026, opción B): reserva automática real en Tangol; exige TANGOL_BOOKING_LIVE en la pasarela (REQ-11312). Regreso: "false"
    // REQ-11174: API de Extime Travel por TourCMS (Palisis). Pide además TOURCMS_AGENT_ID, el secreto TOURCMS_API_KEY y
    // EXTIME_TOURCMS_CHANNEL_ID (los da TourCMS al registrarnos como agente y Extime al conectar su canal). "true" solo tras
    // la validación de Palisis, preview con la bandera encendida, humo y OK visual del PO.
    "EXTIME_TOURCMS_ENABLED": "false",
    // REQ-11081 (firma 2 del PO, 5-12-2026; REQ-10986): ruta interna /api/ops/prueba-cobro de la prueba automática de cobro en
    // MODO DE PRUEBAS de Stripe (workflow «Prueba de cobro Stripe (modo pruebas)»). Pide además el secreto PRUEBA_COBRO_TOKEN
    // (lo carga el PO en Cloudflare y en GitHub Actions con el mismo nombre). "true" solo mientras se corre la prueba. Regreso: "false".
    "PRUEBA_COBRO_ON": "false", // 11-12-2026 (REQ-11229; PO: «Sí, apágalo»): la prueba de cobro real cerró en verde el 10-12; la ruta interna vuelve a 404. Antes "true" (5-12, REQ-11105). Regreso: "true"
    // Enlace de pago de Stripe para solicitudes (REQ-114..119). "true" solo tras migración 0013, webhook creado y OK del PO.
    "STRIPE_ENABLED": "true",
    // REQ-081: post-tour (correo o WhatsApp) que promueva tours de FREETOUR. "true" solo con autorización escrita en docs/freetour/autorizaciones.md.
    // REQ-11201: "true" por decisión del PO (10-12-2026 18:56 CDMX, «Sí, con consentimiento y baja») e instrucción del 11-12-2026
    // («PRENDELO D EUNA VEZ», REQ-11222); autorización de soporte de FREETOUR 2-12-2026. Solo el correo de después del tour, con
    // consentimiento guardado y sin baja (REQ-11204). Regreso: "false".
    "FREETOUR_POSTTOUR_PROMO_ENABLED": "true",
    // REQ-081: chatbot (Mila u otro) que ofrezca o reserve tours de FREETOUR. "true" solo con autorización escrita.
    // REQ-11205: "true" por decisión del PO (10-12-2026 14:58 CDMX, «Sí, con el sí de soporte»; soporte de FREETOUR 2-12-2026:
    // «Sí» al asistente, docs/freetour/autorizaciones.md). Regreso: "false".
    "FREETOUR_CHATBOT_ENABLED": "true",
    // Taxonomía T7 (REQ-428, REQ-429): el carrito usa el formato (excursiones → day_trip, entradas → tickets) y la primera tarjeta
    // del carrusel se elige por formato. Sin efecto visible mientras «Arma tu viaje» esté apagada. "true" con preview, humo y OK del PO.
    "TAXONOMY_CART_ENABLED": "true",
    // REQ-408 / REQ-409 (taxonomía T2b): recálculo de la clasificación en las tablas propias al cerrar cada sync.
    // "true" solo con la migración 0017 aplicada, preview, prueba de humo y OK del PO. Nada del sitio la lee todavía (T3).
    // REQ-3510 (INC-015): detenida. Cada corrida dejaba ~50 mil filas en ExperienceTaxonomy sin borrarlas y la base D1
    // llegó a ~9,998 MB de 10 GB. Se vuelve a encender solo con la limpieza de REQ-3511, preview, humo y OK del PO.
    // REQ-10669 / REQ-10676 (olas D4/D5, sin variable nueva por el tope de 128): "guardar" = el cron guarda una fila por
    // tour en ExperienceClass (migración 0046, sin crecer); "guardar,leer" = además las páginas la leen. "true" sigue
    // siendo el recálculo viejo de la 0017 (detenido). Se enciende con la 0046 aplicada, preview y humo.
    "TAXONOMY_SYNC_ENABLED": "guardar,leer", // 16-12-2026 (REQ-11445; PO en la tarjeta del hilo, 00:38 CDMX: «Sí, guardar y leer»): el cron guarda la clasificación por tour (0046 aplicada) y /tours y destinos la leen. Regreso: "false"
    // Taxonomía T3 (REQ-406…408, REQ-261): Free tour = formato pieza-libre (sin 8, 17, 20, 24, 26, 28, 29, 30, 31, 35), sin online,
    // servicios ni categorías sin mapear en /destinos, /la-primera-pieza, sitemaps, inicio y venta cruzada; traslados de FREETOUR a Traslados.
    // "true" con preview, prueba de humo y OK del PO (después de PRIMERA_PIEZA_ENABLED, ya encendida).
    "TAXONOMY_PUBLISH_ENABLED": "true",
    // Reclasificación con linaje (REQ-750…756, Ola R2): procedencia por término, mapeos por agencia desde la denominación
    // original y overrides manuales. Requiere TAXONOMY_SYNC_ENABLED y las migraciones 0022 y 0023 aplicadas (con OK del PO).
    // "true" con preview, prueba de humo y OK del PO.
    "TAXONOMY_LINEAGE_ENABLED": "false",
    // Taxonomía T4 (REQ-412, REQ-413): /tours con «Tipo de experiencia» (?formato=), sin chips en cero, noindex en combinaciones
    // y ?tipo_act= traducido. "true" con preview, prueba de humo y OK del PO (después de TAXONOMY_PUBLISH_ENABLED).
    "TAXONOMY_FILTERS_ENABLED": "true",
    // Taxonomía T5 (REQ-414…416, REQ-433, G-T9): chips de formato en la ciudad, etiqueta en la ficha y copy por formato
    // («con un guía local» solo con guía en persona). Requiere TAXONOMY_PUBLISH_ENABLED. "true" con preview, humo y OK del PO.
    "TAXONOMY_LABELS_ENABLED": "true",
    // Ficha única, ola 3 (REQ-10686, REQ-10687): bloque único de taxonomía (tipo + hasta 3 temas + atributos) que leen
    // igual la tarjeta, la ficha y el marcado; prende los atributos de la decisión 11 (REQ-10659). Requiere
    // TAXONOMY_PUBLISH_ENABLED. Encendida el 15 nov 2026 en su propio PR (autopilot, opción C del PO en #556: olas 0–7),
    // con preview, humo a 390/1366 y revisión visual. Regreso: "false".
    "TAXONOMY_BLOCK_ENABLED": "true",
    // Taxonomía T6b (REQ-421…424): ficha del viaje con dificultad 1–5, tipo de grupo y rango de días. Extras (confort, guía,
    // perfil, altitud) tras TAXONOMY_CIRCUIT_EXTRA_ENABLED (sin dato hoy). "true" con preview, humo y OK del PO.
    "TAXONOMY_CIRCUITS_ENABLED": "true",
    "TAXONOMY_CIRCUIT_EXTRA_ENABLED": "false",
    // REQ-262…267: bloque de venta cruzada (sin FREETOUR, regla B3) en confirmación, recordatorios, cambio y post-tour.
    // Nunca en rechazo ni cancelación. "true" con preview, prueba de humo y OK del PO. Decisión del PO (6-11 09:07):
    // la única restricción es no promover FREETOUR; no se exige la lista «No publicidad».
    "EMAIL_CROSS_SELL_ENABLED": "true",
    // REQ-083: casilla «soy mayor de edad» obligatoria en la reserva. "true" con preview, prueba de humo y OK del PO.
    // REQ-3310: encendida (PO, 12 nov 2026), después de REQ-3309.
    // REQ-11408: tras la coma, la lista de espera (REQ-11165) sin variable nueva (tope de 128): "lista-espera-preview" la
    // enciende solo en hosts de preview para el humo; "lista-espera" en producción solo con OK del PO; "lista-espera-whatsapp"
    // ofrece además el aviso por WhatsApp (plantilla de Meta aprobada y OK del PO). Regreso: "true" (no toca datos).
    // REQ-11424: "lista-espera" encendida en producción, solo correo (OK del PO en tarjeta, 13-12-2026 17:06 CDMX).
    "ADULT_CONTACT_CHECK_ENABLED": "true,lista-espera",
    // REQ-084: casilla de marketing (LFPDPPP) en el registro. "true" con texto aprobado por PO y abogado y con el consentimiento guardado (migración).
    // REQ-11221: "true" por instrucción del PO (11-12-2026 06:07 UTC, «SI FUSIONALO Y PRENDELO DE UNA VEZ», REQ-11222): casilla opcional
    // de recomendaciones en el paso de reserva, guardada con fecha, versión y método (REQ-11202, migración 0039). Regreso: "false".
    "MARKETING_CONSENT_ENABLED": "true",
    // REQ-084, REQ-10788: página /cookies y banner informativo con el texto del dictamen del abogado (19-11-2026, punto 4).
    // Encendida el 19-11-2026 con humo en preview con la bandera encendida. Regreso: "false" (la página da 404 y el banner no sale).
    "COOKIES_POLICY_ENABLED": "true",
    // REQ-139 (gate G5): atribución CC BY 4.0 de GeoNames, solo en /terminos (no en el pie). "true" cuando el geonameid
    // o datos de GeoNames se vean en el sitio (JSON-LD, hubs), con preview, prueba de humo y OK del PO.
    // REQ-3309: encendida (PO, 12 nov 2026); GeoNames ya es fuente en producción (GEO_SOURCES_IN_PRODUCTION).
    "GEO_ATTRIBUTION_ENABLED": "true",
    // REQ-221 (PO, 6 nov 2026): ENCENDIDA. REQ-148..152: ventana de solo lectura del catálogo para el agente de WhatsApp (ZoeFel IA). Con OK
    // del PO; la llave AGENTE_TOKEN viaja con la versión (REQ-188).
    "AGENTE_API_ENABLED": "true",
    // REQ-11175 (PO, 10-12-2026: «lo debe atender Mila, nada se lo impide»): /api/agente/cliente, reservas y pagos del titular
    // verificado (su WhatsApp, o folio y correo) para que Mila atienda un folio. Nació apagada (#1028); ENCENDIDA el 10-12-2026 (REQ-11177, autopilot REQ-10743, humo verde). Regreso: "false".
    "AGENTE_CLIENTES_ON": "true",
    // REQ-11192: Mila ejecuta cambios de fecha y cancelaciones (POST /api/agente/gestion). REQ-11193: liberar retenciones.
    // Los reembolsos nunca salen solos: piden el OK del PO (poAprobado).
    // ENCENDIDA el 11-12-2026 (REQ-11208, autopilot REQ-10743, humo verde): no mueve dinero por sí sola (cambios de fecha y
    // cancelaciones sin cobro; reembolsos solo con el botón del PO). Regreso: "false".
    "AGENTE_GESTION_ON": "true",
    // REQ-11230 (PO, 11-12-2026: «Sí, solo liberar», sin prueba de $14): Mila libera retenciones (sin cargo) al cancelar según
    // la política del proveedor. Los reembolsos siguen pidiendo el botón del PO (REQ-11207/11213). Regreso: "false".
    "AGENTE_DINERO_ON": "true",
    "TRANSFERS_ENABLED": "true",
    "AFFILIATES_ENABLED": "true",
    // La Primera Pieza (REQ-093, REQ-103): menú con La Primera Pieza y Destinos, y /llms.txt. "true" solo cuando
    // existan /la-primera-pieza y /destinos (Olas 3 y 4), con preview, prueba de humo y OK del PO.
    "PRIMERA_PIEZA_ENABLED": "true",
    // URL por idioma (Gate 3, REQ-650…676): /en, /pt, /fr, /it, /de con el idioma de la URL; la cookie solo sugiere.
    // Apagada = como hoy (idioma por cookie, /en/... da 404). "true" con preview encendido, prueba de humo y OK del PO.
    // REQ-677: encendida con OK del PO (Gate 3 «URL por idioma ya»), tras Olas 0–3 en main y ensayo #216 en verde.
    // REQ-11427 / REQ-11033 (cron de traducciones, sin variable nueva: el Worker está en el tope de 128): la lista
    // "true,traducir-viajes" traduce los viajes publicados y "true,traducir-viajes,traducir-tours" además los tours de
    // Tangol (requiere la migración 0049). Viajes y Tangol ENCENDIDOS con el OK del PO (17-12-2026); la 0049 se aplicó en producción el 18-12 (run 50249408736).
    // REQ-11519: «descripciones-propias» enciende el cron de descripción propia por ficha (migración 0050 aplicada el 18-12-2026).
    "LOCALE_URLS_ENABLED": "true,traducir-viajes,traducir-tours,descripciones-propias",
    // Carruseles del home (REQ-450, REQ-453): «Los más elegidos» por medidor de reseñas (bayesiano, cualquier proveedor)
    // y «Excursiones de un día». "true" con preview con la bandera encendida, prueba de humo y OK del PO.
    "CARRUSELES_HOME_ENABLED": "true",
    // Página /nosotros (REQ-240…245). Apagada = 404 y sin enlace en el pie. "true" con preview encendido, prueba de humo y OK del PO.
    "NOSOTROS_ENABLED": "true",
    // Página /contacto y su formulario (REQ-246…249). Envía con Resend al buzón de EMAIL_REPLY_TO. Apagada = 404 y sin enlace.
    // "true" con preview encendido, prueba de humo y OK del PO.
    "CONTACTO_ENABLED": "true",
    // Página /asesores «Habla con un asesor de viaje» (REQ-250…252): WhatsApp del asesor y formulario corto. Apagada = 404.
    // "true" con preview encendido, prueba de humo y OK del PO.
    // REQ-3382: encendida (PO, 12 nov 2026: buzón info@ confirmado, REQ-1320).
    "EXPERTOS_ENABLED": "true",
    // Blog /blog (REQ-253…263): índice, pilares y artículos desde src/blog/content. Apagada = 404 y sin enlace.
    // REQ-982 (reemplaza REQ-624): encendida con el gate «Publica solo cada día» (docs/gates-blog-diario-2026-11-06.md),
    // preview y prueba de humo. Sin artículos publicados, /blog da 404 y no se enlaza; cada entrada la publica blog-diario.yml.
    // Para apagar: "false" en un PR (las entradas se conservan).
    "BLOG_ENABLED": "true",
    // Redes del día (REQ-1076): publicación automática por red desde .github/workflows/redes-diario.yml. Apagadas = el
    // workflow deja los textos y láminas en el issue «Redes del día» para publicarlos a mano. "true" solo con los
    // tokens del PO como secretos de GitHub (docs/redes/conexion.md), una red por PR y con su OK.
    // REQ-11231: LinkedIn encendida con OK del PO (tarjeta, 11-12-2026) como la página de Travel Puzzle: "pagina" =
    // encendida solo para la página; sin el secreto LINKEDIN_ORG_ID no publica (no cae al perfil). "true" = página o
    // perfil. Para apagar: "false" en un PR. (Sin variable nueva: el Worker está en el tope de 128.)
    "SOCIAL_LINKEDIN_ENABLED": "pagina",
    "SOCIAL_FACEBOOK_ENABLED": "true",
    "SOCIAL_INSTAGRAM_ENABLED": "true",
    // «Arma tu viaje» y carrusel de acompañamiento (REQ-104…110). Apagada = /arma-tu-viaje responde 404. "true" con preview y OK del PO.
    "ARMA_TU_VIAJE_ENABLED": "true",
    // Cobros del carrito por adaptador (paymentUrl de Stripe, REQ-107). Candado de pagos: "true" solo con OK del PO.
    "CART_PAYMENTS_ENABLED": "true", // 6-12-2026 (constructora Fable, REQ-11130; PO en vivo: «hazlo ya todo en real y prende»; tras REQ-11129 con humo verde): cobros del carrito por Stripe en real. Regreso: "false"
    // Tarjetas de asesoría de visa y ETIAS en el carrusel (REQ-109). "true" con OK del PO.
    "VISA_ENABLED": "false",
    "ETIAS_ENABLED": "false",
    // Copia exacta del crudo de cada proveedor en R2 PRIVADO (REQ-740…748, Ola R1). REQ-774 (candado 5 del gate
    // docs/gates-copia-exacta-2026-11-07.md): encendida con bucket travel-puzzle-raw, binding RAW_ARCHIVE y 0022/0023 aplicadas.
    // El sync diario guarda la versión 1 de cada tour de FREETOUR; si R2 o D1 fallan, el sync sigue (REQ-744).
    // Regreso: volver a "false" (los objetos y filas quedan, nadie los lee).
    "RAW_ARCHIVE_ENABLED": "true",
    // REQ-586: IndexNow (Bing y demás; Google no participa). "true" solo con INDEXNOW_KEY cargada como variable
    // (la crea el PO; es pública por diseño), preview con la bandera encendida, prueba de humo y OK del PO.
    "INDEXNOW_ENABLED": "true",
```
