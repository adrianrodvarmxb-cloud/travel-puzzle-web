# Estrategia para posicionar Travel Puzzle fuera de México (REQ-11549)

Petición literal (Adri, 18-12-2026 14:17 UTC): «ahora necesito que armes strategia para pocisonar la pagina en paises potenciales revisando que no eistan complicaciones de oeracion de cualquier tipo donde podamos pocisionar la agencia aprte d mexico aprovecnado los idiomas que ya tiene la pagina».

Estado: **G1 firmado** (Adri, 18-12-2026 14:31 UTC: «pues arma el plan con estas tres fases y en en los otros idiomas no ??» → las tres opciones como fases en secuencia, más una fase para francés, alemán e italiano). G2 firmado (mantener `.com.mx` y medir 90 días). G3 firmado (esperar el dictamen de la UE; llegó el 18-12). **Europa (18-12-2026 14:56 UTC, tarjeta de Consulta Legal): «Dejar de dirigirnos a Europa»** → sin precios en EUR/GBP ni moneda local europea (REQ-11566), sin medición de GA4 en el EEE y el Reino Unido (REQ-11567), sin campañas ni contenido dirigido a Europa; la fase 4 queda congelada hasta que Adri decida contratar representante y garantía de paquetes. Las páginas en fr/de/it siguen publicadas. **G4 firmado** (Adri, 18-12-2026 15:38 UTC, sobre la tarjeta de Big Bus: «prendelo hasta que quede con API creo ya contestaron»): Big Bus sigue a la venta en el sitio como hoy, pero queda fuera de contenido y campañas dirigidas a otros países hasta que su integración por API (OCTO) esté en vivo y la v3.1 (consentimiento al 3 % en la 3.3) esté firmada; entonces se enciende.

> **Orden (Adri, 18-12-2026 15:58 UTC):** antes de la fase 1 va el posicionamiento orgánico en México, `docs/seo/estrategia-mexico-organico-2026-12-18.md` (REQ-11574).

## 1. Las fases en una línea

**Fase 1:** Colombia, Chile y Perú (español) + inglés para quien viaja a México. **Fase 2:** Brasil (portugués). **Fase 3:** Estados Unidos (inglés y español). **Fase 4:** Europa (español de España, francés, alemán, italiano y portugués de Portugal). Las cuatro usan los 6 idiomas que ya tiene el sitio; ninguna fase pide páginas nuevas.

## 2. Lo que ya existe (no se construye otra vez)

| Pieza | Evidencia |
|---|---|
| 6 idiomas con URL propia (es, en, pt, fr, it, de), hreflang y `x-default` = español | `src/i18n/lib/locales.ts`; `LOCALE_URLS_ENABLED` en `wrangler.jsonc:304`; `docs/plan-urls-idioma.md` |
| Viajes y tours traducidos solos | PRs #1345, #1346, #1373, #1407 |
| Precio en la moneda del visitante (COP, CLP, PEN, BRL, USD, EUR…) con el 3 % | REQ-11458, `src/fx/lib/moneda-visitante.ts`, `src/ficha/lib/local-price.ts:29-35` |
| Términos, privacidad y cookies en 6 idiomas | REQ-10802 (PR #1249) |
| Selector de lada en formularios; acompañamiento en el idioma de la compra | PR #1309; frente #1425 |
| Blog en 6 idiomas | PR #1395 |
| Search Console (propiedad por prefijo de URL) y GA4 con consentimiento | memoria `topic-cluster-seo` |

## 3. Complicaciones de operación encontradas

Semáforo: 🟢 no frena, 🟡 se resuelve antes de esa fase, 🔴 frena ese mercado.

| # | Tema | Qué encontré | Afecta a | Semáforo | Qué hacer |
|---|---|---|---|---|---|
| C1 | Dominio `.com.mx` | Google toma los dominios de país (ccTLD) como señal de que el sitio es para ese país. `.mx` no está en la lista de los que trata como genéricos. hreflang ayuda con el idioma, no con el país. | Todos los países | 🟡 | Medir 90 días con el dominio actual (fase 1). Si las impresiones fuera de México no crecen, evaluar `travelpuzzle.com` con 301 (DNS = candado, decide Adri, G2). |
| C2 | Visa y requisitos | Los datos son **para pasaporte mexicano** (`src/ficha/lib/visa-pais-datos.json:3`). Un colombiano o un chileno vería requisitos que no son los suyos. | Todos | 🔴 hasta corregir | En la fase 0, que la sección diga «para pasaporte mexicano» y enlace a la fuente oficial del país del visitante, u ocultarla fuera de México. Se folia en la fase 0. |
| C3 | Cobro en pesos | Stripe cobra **siempre en MXN** (`chargeAmount`, `src/trips/lib/money.ts`). El banco del cliente extranjero le suma su conversión y comisión. Brasil suma IOF de 3.5 % a toda compra internacional con tarjeta. Argentina mantiene la percepción a cuenta de Ganancias en compras al exterior (las notas de 2026 se contradicen sobre el porcentaje). Stripe puede cobrar recargo por tarjeta extranjera: **por verificar en el tablero de Stripe**. | Todos; fuerte en BR y AR | 🟡 (BR) 🔴 (AR como comprador) | Aviso claro en la compra: «Tu banco puede cobrar comisión por compra internacional». Sin métodos locales (Pix, PSE) en la fase 1. |
| C4 | Big Bus, cláusula 4.7 | Dictamen 18-12 (`legal/consulta-legal/dictamenes/2026-12-18-venta-fuera-de-mexico.md`): el 3 % **sí cuenta como inflar** el precio. Consulta Legal agregó el consentimiento de Big Bus al 3 % en la 3.3 de la v3.1 (sale con la v3.1 por Mila). | Big Bus en cualquier país | 🟡 | Mientras Big Bus no firme la v3.1, fuera de la promoción internacional (G4). |
| C5 | FREETOUR y Tangol, cláusula 1.1 | Dictamen 18-12 (`legal/consulta-legal/dictamenes/2026-12-18-venta-fuera-de-mexico.md`): «en México **y** a través de sus plataformas digitales» son dos canales; el del sitio no tiene límite de territorio. | FREETOUR, Tangol | 🟢 | Nada. No hay que escribirles. Siguen las reglas de marca de cada acuerdo. |
| C6 | Datos personales UE y Reino Unido | Dictamen 18-12 (`legal/consulta-legal/dictamenes/2026-12-18-venta-fuera-de-mexico.md`): el RGPD **ya aplica hoy** (páginas fr/de/it y precios en EUR) y el UK GDPR también (precios en GBP). Hace falta representante en la UE y en el Reino Unido. | Todos los visitantes de la UE y el Reino Unido | 🔴 hasta resolver | Tarjeta del gasto del representante (la puso Consulta Legal). Fase 0: aviso de privacidad en 6 idiomas con el representante y la base jurídica, y aviso de cookies en fr/de/it (obligación legal; reemplaza la decisión de dejarlo en es/en). |
| C7 | Viajes combinados UE | Dictamen 18-12 (`legal/consulta-legal/dictamenes/2026-12-18-venta-fuera-de-mexico.md`): la reforma es la Directiva (UE) 2026/1024 (aplica desde el 29-03-2029), pero el art. 17.1 vigente ya alcanza a organizadores de fuera de la UE que dirigen su actividad allá. | Residentes del EEE | 🔴 para paquetes | No se venden paquetes a residentes del EEE (varios días con hotel, o «Arma tu viaje» con hotel o traslado más tour), ni por Mila. Tours de un día y combinaciones de solo actividades, sí. Va en la fase 0 si ya hay solicitudes; si no, en la fase 4. |
| C8 | Leyes de «Seller of Travel» en EE. UU. | Dictamen 18-12 (`legal/consulta-legal/dictamenes/2026-12-18-venta-fuera-de-mexico.md`) (corrige la versión anterior de este plan): California también cubre transporte terrestre si el total pasa de USD 300 (B&P 17550.1(a)(2)); Florida aplica a no residentes que ofrecen tours a personas en Florida (fianza de hasta USD 25,000). | EE. UU. | 🟡 | Fase 3: solo tours de un día de menos de USD 300 hasta tener los registros; los registros van en tarjeta al abrir la fase 3. |
| C9 | Canadá | Dictamen 18-12 (`legal/consulta-legal/dictamenes/2026-12-18-venta-fuera-de-mexico.md`): TICO (Ontario) no aplica sin un local allá. | Canadá | 🟢 | Sin trámite. |
| C10 | Facturación e impuestos | Ventas a extranjeros: tasa de IVA, RFC genérico y comprobante. | Todos | 🟡 | Confirmar con el contador antes de la primera venta fuera de México. |
| C11 | Atención | Mila atiende por WhatsApp en horario de CDMX. Falta verificar que Mila de Travel Puzzle conteste bien en pt, fr, de, it. El aviso de cookies sigue solo en es/en (decisión de Adri, gate 3 legal). | Todos | 🟡 | Probar 5 conversaciones por idioma en el número de prueba antes de cada fase. |
| C12 | Memoria del Worker | El índice del catálogo pesa por idioma (L-043, INC-032). Agregar variantes por país (es-CO, es-CL) lo multiplica. | Técnico | 🟢 si no se agregan | No crear URLs por país; un idioma, una URL, y el contenido apunta al país. |

## 4. Fases

Cada fase abre cuando sus frenos (columna «Antes de abrir») están resueltos y la anterior lleva al menos 4 semanas con contenido publicado. Una fase que espera un dictamen no detiene a la siguiente si esta ya no tiene frenos.

| Fase | Países | Idioma | Qué se promueve | Antes de abrir |
|---|---|---|---|---|
| 0 (técnica, 1 semana) | — | todos | Nada nuevo a la vista | Arreglo de visa (C2), aviso de cobro con tarjeta extranjera (C3), línea base de Search Console y GA4 por país, revisión de hreflang en 20 URLs, dictamen de Consulta Legal (llegó el 18-12), aviso de privacidad en 6 idiomas con representante y base jurídica, y aviso de cookies en fr/de/it (C6); con la decisión de dejar de dirigirnos a Europa, en su lugar van REQ-11566 (sin moneda local europea) y REQ-11567 (sin GA4 en el EEE y el Reino Unido) |
| 1 | Colombia, Chile, Perú (+ Ecuador, Panamá, Costa Rica, Guatemala, Rep. Dominicana sin campañas) | es | Europa, Perú, Argentina, Brasil, Asia, Caribe mexicano y CDMX | Fase 0 |
| 1 | Viajeros que buscan en inglés qué hacer en México | en | Tours de un día en CDMX y el Caribe mexicano, solo posicionamiento orgánico (sin campañas por país; las de EE. UU. y Canadá van en la fase 3) | Fase 0; sin cruceros ni viajes de varios días (C8) |
| 2 | Brasil | pt | Argentina (Tangol), Chile, Perú, Europa | LGPD (dictamen 18-12 §6): aviso de privacidad en portugués con derechos del art. 18, encarregado (Claudia o Adri) y base legal; aviso del IOF de 3.5 % en la compra (C3); 5 conversaciones de prueba de Mila en portugués (C11) |
| 3 | Estados Unidos (público general e hispano) | en, es | Europa, Latinoamérica, Asia | Solo tours de un día de menos de USD 300 hasta los registros de California y Florida (C8) |
| 4 (CONGELADA) | España, Francia, Alemania, Italia, Portugal | es, fr, de, it, pt | Nada mientras esté congelada | Adri decidió «Dejar de dirigirnos a Europa» (18-12). Se descongela solo si decide contratar representante UE y Reino Unido y garantía de paquetes. |
| — | Argentina como comprador | es | Sigue como **destino** (Tangol) | La percepción a las compras al exterior (C3) |

**¿Y francés, alemán e italiano?** Siguen publicados y Google los indexa, pero no nos dirigimos a Europa (decisión de Adri del 18-12): sin precios en EUR ni GBP, sin medición en el EEE y el Reino Unido, y sin campañas ni contenido para europeos. Sirven a quien lee esos idiomas fuera de Europa. Los paquetes no se venden a residentes del EEE aunque lleguen sus solicitudes (C7).

## 5. Cómo se posiciona en cada fase

1. **Contenido:** 3 temas de blog o guía por país y por pilar, con la plantilla de 14 bloques y E-E-A-T de Adri y Claudia («Europa desde Bogotá: qué reservar antes», «Machu Picchu saindo de São Paulo», «Day trips from Mexico City»). Sin páginas nuevas de primer nivel.
2. **Enlaces:** saldo de Getlinko (US$1,000) en medios de viajes del país de la fase, además de la nota de Milenio.
3. **Mila:** 5 conversaciones de prueba por idioma en el número de prueba (precio, «está caro», visa, tour de un día, cambio de fecha) antes de abrir cada fase.
4. **Medición:** las metas de la sección 6 por fase, revisadas a los 90 días de abrirla.

## 6. Cómo se mide (meta a 90 días, revisión 18-03-2027)

| Indicador | Línea base | Meta |
|---|---|---|
| Impresiones en Search Console de los países de la fase | se toma en la fase 0 | ×3 |
| Clics desde fuera de México | se toma en la fase 0 | ≥ 25 % del total |
| Reservas o solicitudes de clientes fuera de México | se toma en la fase 0 | ≥ 10 en 90 días |
| Conversaciones de Mila desde ladas fuera de México | se toma en la fase 0 | ≥ 30 en 90 días |

## 7. Decisiones para el PO (una por una)

- **G1. Países y orden.** FIRMADO 18-12-2026: las tres opciones como fases 1, 2 y 3, más la fase 4 para Europa.
- **G2. Dominio.** FIRMADO 18-12-2026 14:36 UTC: mantener `.com.mx` y medir 90 días; se vuelve a evaluar el 18-03-2027 con las impresiones fuera de México.
- **G3. UE (RGPD y paquetes).** FIRMADO 18-12-2026 14:37 UTC: esperar el dictamen de Consulta Legal antes de promover en Europa; las páginas en fr/de/it siguen publicadas. Consulta en `/mnt/project-files/estrategia-internacional/consulta-legal-ue-eeuu.md`.
- **G4. Big Bus fuera de México.** FIRMADO 18-12-2026 15:38 UTC: fuera de la promoción internacional hasta que quede con API (OCTO) en vivo y la v3.1 firmada; entonces entra.

## 8. Comandos /goal (goal-builder)

- Interactivo: `/goal Fase 0 de REQ-11549: exportar Search Console por país (CSV con ≥ 1 fila de CO, CL y PE), revisar hreflang en 20 URLs con 0 errores de checkHreflang, y PR con el arreglo de visa (C2) con npx vitest run del archivo en verde y humo 390/1366 verde. Evidencia: salida de terminal de vitest, checkHreflang y smoke. Tope: 20 turnos.`
- Sin supervisión: `/goal Sin preguntar: correr npx tsx src/scripts/smoke.ts sobre /en/, /pt/, /destinos con visitante de CO, CL, PE (bloqueando /api/precio-local) y reportar 0 pageerror y precios en COP/CLP/PEN en 3 de 3 países. Evidencia: salida del humo. Tope: 10 turnos. Si falla, NO PUBLICAR.`

## Fuentes externas

- Google, sitios multirregionales y ccTLD: https://developers.google.com/search/docs/specialty/international/managing-multi-regional-sites
- California Seller of Travel: https://oag.ca.gov/travel y https://www.oag.ca.gov/travel/reg-faqs
- Florida Sellers of Travel: https://www.flsenate.gov/Laws/Statutes/2025/559.928
- TICO Ontario: https://tico.ca/travel-professionals/registration-information.html
- RGPD art. 27: https://iapp.org/news/a/representatives-under-art-27-of-the-gdpr-all-your-questions-answered
- Directiva 2015/2302: https://www.legislation.gov.uk/eudr/2015/2302/chapter/I y reforma PE-CONS 4/26: https://data.consilium.europa.eu/doc/document/PE-4-2026-INIT/en/pdf
- IOF Brasil 3.5 %: https://www.jb.com.br/editorias/2026/12/04/iof-cartao-de-credito-internacional-2026-3-5-por-cento-viagem.html
- Argentina, percepción: https://www.arca.gob.ar/regimen-devolucion-percepciones/percepcion/operaciones.asp
