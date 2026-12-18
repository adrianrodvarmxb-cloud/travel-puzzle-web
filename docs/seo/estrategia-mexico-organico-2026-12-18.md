# Posicionamiento orgánico en México (REQ-11574)

Petición literal (Adri, 18-12-2026 15:58 UTC): «sobre la estrategia de posicionamiento en otros países, encarga al mismo agente que antes de eso aplique y diseñe una estrategia estudiando a los referentes de posicionamiento orgánico en México».

Dueña: Rubí (la misma de REQ-11549). Va **antes** de la fase 1 internacional. Decisiones a Adri, una por una en tarjeta.

Estructura de carpetas: no cambia. Archivo nuevo: este documento.

## 1. Quién gana hoy en Google México (búsquedas reales, 18-12-2026)

| Búsqueda (desde México) | Primeros lugares | Qué tipo de página gana |
|---|---|---|
| viaje a Europa desde México paquete | Mundo Joven, Mega Travel, Liverpool Viajes, Travel Viajes Group, Expedia, Espíritu Aventurero | Hub por región «Viajes a Europa desde México» con salidas 2026/2027, precio por persona y lista de circuitos |
| viaje a Perú desde México todo incluido | Travel Viajes Group, perumexico.com, De Viaje, Turismocity, mexicotours | Hub por país «desde México», con vuelo, en pesos o USD |
| viaje a China desde México | granviajechina, Airoo (con «¿Necesito visa?»), gurudeviaje | Guía + hub con requisitos para mexicanos |
| tours en Cusco Machu Picchu en español | Mundo Joven, Inca Rail, cuscoperu, **Civitatis /mx/**, Tripadvisor, Viator es-MX | Página por **atracción** que junta todos los productos |
| free tour Madrid en español | Civitatis, blogs de free tours, Hellotickets .com.mx | Ficha del free tour + listados «los mejores free tours» |
| qué hacer en Ciudad de México tours | El Tourismo, Time Out México, Trip.com, blogs | Editorial (blog), no tiendas |

Travel Puzzle sí está indexado (`site:` devuelve /destinos de muchos países), pero no aparece en ninguna de estas búsquedas.

## 2. Qué hacen los referentes que nosotros no

1. **Intención mexicana en título y H1.** Mega Travel: título «Viajes a Europa desde México», H1 igual, H2 «Paquetes a Europa con vuelo incluido, salidas 2026 y 2027». Mundo Joven: «Tours a Europa desde México: paquetes, con o sin vuelo, salidas 2027». Nuestro hub de Perú dice solo «Perú | Travel Puzzle» y «Free tours y tours en Cusco, Lima y Chiclayo…».
2. **Preguntas frecuentes con datos para mexicanos.** Mega Travel publica FAQPage; Airoo contesta «¿Necesito visa?» en el hub de China. Nosotros ya tenemos «Visa y requisitos» para pasaporte mexicano por país (REQ-11473 y REQ-11565), pero solo dentro de la ficha, no en el hub ni como FAQPage.
3. **Página por atracción** (Civitatis «Machu Picchu»: todos los tours, boletos, trenes y rutas en una página, con H2 por producto, mejor época y opiniones). Nosotros solo tenemos país → ciudad → ficha.
4. **Español de México.** Civitatis tiene versión /mx/ (hreflang es-MX) y dice «boletos», no «entradas». Nuestro español es neutro y el hreflang es «es».
5. **Precio por persona y salidas visibles en el listado.** Ya lo tenemos en pesos finales; falta en título/descripción del hub.
6. **Autoridad.** Los mayoristas tienen años de enlaces y sucursales. Lo cubre el plan de Getlinko (medios mexicanos) que ya lleva Rubí.

Lo que ya está bien y no se toca: www → apex con 301 (REQ-11526), URLs con filtro redirigen (p. ej. `/tours?countryId=28` → 301 a `/destinos/cl`), BreadcrumbList + ItemList + TouristDestination en el hub, sitemaps con hreflang.

## 3. Estrategia (en orden)

| # | Acción | Referente | Tipo | Gate |
|---|---|---|---|---|
| M1 | Título, H1 y descripción de los hubs de país en español con intención «Viajes y tours a {país} desde México», precio «desde» en pesos y número de experiencias | Mega Travel, Mundo Joven | Código, visible | G-MX1 |
| M2 | Bloque «Preguntas frecuentes para viajar desde México» en cada hub (visa para pasaporte mexicano, cómo se paga en pesos, mejor época, guía en español) + FAQPage. Solo datos que ya existen en el sitio | Mega Travel, Airoo | Código, visible | G-MX2 |
| M3 | Páginas por atracción (Machu Picchu, Gran Muralla, Teotihuacán, Torre Eiffel…) que junten todos los productos, solo donde haya 3 o más | Civitatis | Página nueva | G-MX3 |
| M4 | Vocabulario de México en español: «boletos» en vez de «entradas» en textos fijos | Civitatis /mx/ | Código, visible | G-MX4 |
| M5 | Blog: temas «desde México» (vuelos, visa, presupuesto en pesos) enlazados a cada hub; CDMX y Caribe como guía editorial (ahí ganan los medios, no las tiendas) | Time Out, El Tourismo | Contenido, rutina diaria | Sin gate (ya firmado en REQ-11268) |
| M6 | Medición: línea base de Search Console por consulta y por hub, revisión a 30 y 90 días | — | Medición | Sin gate |
| M7 | Autoridad: notas en medios mexicanos con enlace a los hubs (Getlinko, H-62) | — | Dinero | Ya en tarjeta de Getlinko |

Gates para Adri (uno por uno, en tarjeta):

- **G-MX1 FIRMADO** (Adri, 18-12-2026 16:10 UTC, tras la investigación de 7 referentes `investigacion-titulos-pais-2026-12-18.md`): «Viajes a {país} desde México: circuitos y tours | Travel Puzzle»; países sin circuitos de agencia: «Tours en {país} desde México: free tours y excursiones | Travel Puzzle».
- **G-MX2 FIRMADO** (16:11 UTC): «Sí, solo con datos que ya hay» → REQ-11577, PR #1446.
- **G-MX3 FIRMADO** (16:14 UTC): «Sí, solo con 3 o más tours» → REQ-11579.
- **G-MX4 FIRMADO** (16:15 UTC): «Mantener entradas» → REQ-11580.

Cada acción de código lleva su folio, pruebas primero, humo 390/1366 y OK visual de Adri antes de publicar.

## 4. Unit tests previstos

- M1: `src/destinations/lib/hub-copy.test.ts` (ya existe) + casos REQ nuevos para el título y la descripción «desde México».
- M2: prueba nueva junto a `src/ficha/lib/visa-pais.test.ts` para el armado de preguntas y el JSON-LD FAQPage (sin preguntas sin dato).
- Comando: `npx vitest run src/destinations/lib/hub-copy.test.ts`.

## 5. Cómo se mide

- Línea base (antes de publicar M1): impresiones, clics y posición media de las consultas «viaje(s) a {país} desde México», «tours en {ciudad}» y del hub de cada país, en Search Console (México, 28 días).
- Meta a 90 días: que los 5 hubs con viajes de agencia (Perú, Colombia, China, España, Italia) aparezcan en el top 20 para «viajes a {país} desde México».

## 6. /goal

- Interactivo: `/goal Aplicar M1 y M2 de docs/seo/estrategia-mexico-organico-2026-12-18.md: npx vitest run src/destinations/lib/hub-copy.test.ts en verde con ≥ 4 pruebas REQ nuevas, npx tsc --noEmit sin errores, curl a /destinos/pe muestra «desde México» en <title> y un FAQPage. Tope 25 turnos.`
- Sin supervisión: `/goal Rubí: cada día, una acción de la tabla 3 que tenga gate firmado; evidencia = PR con humo verde o línea en H-63 del libro con fecha. Tope 10 turnos por día.`

Fuentes: búsquedas de Google con ubicación México del 18-12-2026 (Firecrawl); páginas https://www.megatravel.com.mx/viajes-europa, https://mundojoven.com/tours, https://www.civitatis.com/mx/cusco/machu-picchu/; https://marketing4ecommerce.mx/civitatis-turismo-contenidos-seo/ (Civitatis, premio a mejor estrategia SEO en México 2024, redacción manual).

## 7. Folios de las peticiones del 18-12 (Adri 16:17 UTC: «asigna folios para asegurar que se hace todo lo que te pido»)

REQ-11574 estrategia · REQ-11576 títulos de país (PR #1444) · REQ-11577 preguntas frecuentes (PR #1446) · REQ-11579 páginas por atracción · REQ-11580 «entradas» · REQ-11581 título del inicio · REQ-11582 secciones para sitelinks · REQ-11583 Google Business Profile · REQ-11584 blog en Google · REQ-11585 Big Bus internacional · REQ-11566/11567 Europa (PR #1437/#1438).
