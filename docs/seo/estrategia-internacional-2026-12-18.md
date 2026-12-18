# Estrategia para posicionar Travel Puzzle fuera de México (REQ-11549)

Petición literal (Adri, 18-12-2026 14:17 UTC): «ahora necesito que armes strategia para pocisonar la pagina en paises potenciales revisando que no eistan complicaciones de oeracion de cualquier tipo donde podamos pocisionar la agencia aprte d mexico aprovecnado los idiomas que ya tiene la pagina».

Estado: **PENDIENTE de firma del PO** (gates G1 a G4 al final). Nada de esto cambia el sitio hasta que se firme.

## 1. Recomendación en una línea

Empezar por **Sudamérica de habla hispana (Colombia, Chile y Perú)**, que puede comprar hoy sin trámites nuevos, y por el **inglés para quien viaja a México** con tours de un día. Brasil y el público hispano de EE. UU. van en la ola 2, y España y el resto de la Unión Europea hasta que Consulta Legal resuelva dos temas de la UE.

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

Semáforo: 🟢 no frena, 🟡 se resuelve antes de esa ola, 🔴 frena ese mercado.

| # | Tema | Qué encontré | Afecta a | Semáforo | Qué hacer |
|---|---|---|---|---|---|
| C1 | Dominio `.com.mx` | Google toma los dominios de país (ccTLD) como señal de que el sitio es para ese país. `.mx` no está en la lista de los que trata como genéricos. hreflang ayuda con el idioma, no con el país. | Todos los países | 🟡 | Medir 90 días con el dominio actual (ola 1). Si las impresiones fuera de México no crecen, evaluar `travelpuzzle.com` con 301 (DNS = candado, decide Adri, G2). |
| C2 | Visa y requisitos | Los datos son **para pasaporte mexicano** (`src/ficha/lib/visa-pais-datos.json:3`). Un colombiano o un chileno vería requisitos que no son los suyos. | Todos | 🔴 hasta corregir | Antes de la ola 1, que la sección diga «para pasaporte mexicano» y enlace a la fuente oficial del país del visitante, u ocultarla fuera de México. Se folia al firmar G1. |
| C3 | Cobro en pesos | Stripe cobra **siempre en MXN** (`chargeAmount`, `src/trips/lib/money.ts`). El banco del cliente extranjero le suma su conversión y comisión. Brasil suma IOF de 3.5 % a toda compra internacional con tarjeta. Argentina mantiene la percepción a cuenta de Ganancias en compras al exterior (las notas de 2026 se contradicen sobre el porcentaje). Stripe puede cobrar recargo por tarjeta extranjera: **por verificar en el tablero de Stripe**. | Todos; fuerte en BR y AR | 🟡 (BR) 🔴 (AR como comprador) | Aviso claro en la compra: «Tu banco puede cobrar comisión por compra internacional». Sin métodos locales (Pix, PSE) en la ola 1. |
| C4 | Big Bus, cláusula 4.7 | En otra moneda, el precio debe ser «la conversión más cercana» y **no se puede inflar** a propósito. El 3 % sobre la moneda del visitante puede chocar con eso. El documento es la plantilla recibida el 7-12 (v3.1), no un ejemplar firmado. | Big Bus en cualquier país | 🟡 | Consulta Legal revisa la 4.7 contra el 3 % (también aplica en México). Mientras, Big Bus no entra en campañas fuera de México. |
| C5 | FREETOUR y Tangol, cláusula 1.1 | Autorizan vender «en México y a través de sus plataformas digitales (travelpuzzle.com.mx…)». Lectura: vender por el sitio a cualquier país está cubierto. | FREETOUR, Tangol | 🟢 | Consulta Legal confirma la lectura en su próxima revisión; no hace falta escribirle al proveedor. |
| C6 | Datos personales UE | El RGPD aplica a una empresa de fuera de la UE que ofrece servicios a personas en la UE (art. 3.2), y pide un **representante en la UE** (art. 27). Tener el sitio en francés, alemán e italiano y precios en EUR son indicios de que se les ofrece. | UE (es-ES, fr, de, it, pt-PT) | 🔴 para campañas en la UE | Consulta Legal dictamina si ya aplica por tener esos idiomas y cuánto cuesta un representante (G3). |
| C7 | Viajes combinados UE | La Directiva 2015/2302 obliga a quien vende **paquetes** (p. ej. viajes de varios días con hotel) a viajeros de la UE: protección contra insolvencia y responsabilidad del organizador. Decir «solo somos intermediarios» no exime. Un tour de un día sin noche no entra. Hay una reforma de 2026 en curso. | Viajes de varios días y «Arma tu viaje» para la UE | 🔴 para paquetes en la UE | En la UE, solo tours y actividades de un día hasta el dictamen. |
| C8 | Leyes de «Seller of Travel» en EE. UU. | California exige registro a quien vende transporte **aéreo o marítimo** a residentes de California, aunque esté fuera del estado. Los tours terrestres no lo activan, pero los cruceros (p. ej. Galápagos) sí. Florida tiene su propia ley y no encontré si aplica a un vendedor extranjero. | EE. UU. | 🟡 | Ola 2: Consulta Legal revisa California y Florida; sin campañas de cruceros a EE. UU. antes. |
| C9 | Canadá | TICO (Ontario) registra a quien vende «desde» u «operando en» Ontario; no queda claro para un sitio de fuera. | Canadá | 🟡 | Fuera de la ola 1. |
| C10 | Facturación e impuestos | Ventas a extranjeros: tasa de IVA, RFC genérico y comprobante. | Todos | 🟡 | Confirmar con el contador antes de la primera venta fuera de México. |
| C11 | Atención | Mila atiende por WhatsApp en horario de CDMX. Falta verificar que Mila de Travel Puzzle conteste bien en pt, fr, de, it. El aviso de cookies sigue solo en es/en (decisión de Adri, gate 3 legal). | Todos | 🟡 | Probar 5 conversaciones por idioma en el número de prueba antes de cada ola. |
| C12 | Memoria del Worker | El índice del catálogo pesa por idioma (L-043, INC-032). Agregar variantes por país (es-CO, es-CL) lo multiplica. | Técnico | 🟢 si no se agregan | No crear URLs por país; un idioma, una URL, y el contenido apunta al país. |

## 4. Países priorizados

| Ola | País | Idioma | Por qué | Qué se promueve | Freno |
|---|---|---|---|---|---|
| 1 | Colombia | es | Mercado emisor grande en español; precio ya sale en COP | Europa, Perú, Argentina, Brasil, Caribe mexicano, CDMX | C2, C3 |
| 1 | Chile | es | Alto gasto por viaje; precio en CLP | Europa, Perú, Brasil, Asia, México | C2, C3 |
| 1 | Perú | es | Precio en PEN; cercanía con Colombia y Argentina | Europa, Colombia, Argentina, México | C2, C3 |
| 1 | EE. UU. y Canadá (viajeros a México) | en | El sitio sabe de México; tours de un día no activan C8 | CDMX, Caribe mexicano, free tours en México | C1, C11 |
| 2 | Brasil | pt | Gran mercado emisor; viaja mucho a Argentina y Chile | Argentina (Tangol), Chile, Perú, Europa | C3 (IOF, sin Pix), C11 |
| 2 | EE. UU. hispano | es | Mucho público en español | Europa, Latinoamérica | C8 |
| 2 | Ecuador, Panamá, Costa Rica, Guatemala, Rep. Dominicana | es | Ecuador y Panamá usan USD; menos fricción de cambio | Igual que ola 1 | C2, C3 |
| 3 | España | es | Gran mercado, pero es la casa de Civitatis | Latinoamérica y Asia | C6, C7 |
| 3 | Francia, Alemania, Italia, Portugal | fr, de, it, pt | Hoy sirven para quien viaja a México y a Latinoamérica | Solo tours de un día | C6, C7 |
| — | Argentina como comprador | es | La percepción a las compras al exterior encarece cada reserva | Sigue como **destino** (Tangol) | C3 |

## 5. Cómo se posiciona (por ola)

**Ola 0, técnica y sin cambios visibles (1 semana)**
1. Search Console: agregar la propiedad de dominio y exportar el informe por país y por idioma (línea base).
2. GA4: comparativo por país para las sesiones de `/en`, `/pt` y de visitantes de habla hispana fuera de México.
3. Revisar en 20 URLs que hreflang sea recíproco y que cada canonical apunte a sí misma (ya hay `checkHreflang`).
4. Corregir C2 (visa) y poner el aviso de C3 en la compra.

**Ola 1, contenido y autoridad (8 a 12 semanas)**
1. Blog y guías: 3 temas por país emisor y por pilar («Europa desde Bogotá: qué reservar antes», «Machu Picchu desde Santiago»), con la plantilla de 14 bloques y E-E-A-T de Adri y Claudia. Sin páginas nuevas de primer nivel.
2. Enlaces: usar el saldo de Getlinko (US$1,000) en medios de viajes de Colombia, Chile y Perú, además de la nota de Milenio.
3. Inglés para México: pilares de CDMX y Caribe mexicano en `/en`, con FAQ y JSON-LD que ya existen.
4. Mila: 5 conversaciones de prueba por idioma (precio, «está caro», visa, tour de un día, cambio de fecha).

**Ola 2 y 3**: abren solo con lo de su columna «Freno» resuelto y firmado.

## 6. Cómo se mide (meta a 90 días, revisión 18-03-2027)

| Indicador | Línea base | Meta |
|---|---|---|
| Impresiones en Search Console de CO + CL + PE | se toma en la ola 0 | ×3 |
| Clics desde fuera de México | se toma en la ola 0 | ≥ 25 % del total |
| Reservas o solicitudes de clientes fuera de México | se toma en la ola 0 | ≥ 10 en 90 días |
| Conversaciones de Mila desde ladas fuera de México | se toma en la ola 0 | ≥ 30 en 90 días |

## 7. Decisiones para el PO (una por una)

- **G1. Países de la ola 1.** A) Colombia, Chile, Perú + inglés para quien viaja a México (recomendada: no piden trámites nuevos). B) Sumar Brasil desde ya (IOF y sin Pix). C) Empezar por EE. UU. (revisión legal antes).
- **G2. Dominio.** A) Mantener `.com.mx` y medir 90 días (recomendada). B) Comprar `travelpuzzle.com` y mudar con 301 ya (DNS, irreversible en la práctica).
- **G3. UE (RGPD y paquetes).** A) Consulta Legal dictamina antes de cualquier campaña en la UE (recomendada). B) Promover en la UE solo tours de un día sin esperar el dictamen.
- **G4. Big Bus fuera de México.** A) Fuera de campañas internacionales hasta revisar la 4.7 (recomendada). B) Incluirlo.

## 8. Comandos /goal (goal-builder)

- Interactivo: `/goal Ola 0 de REQ-11549: exportar Search Console por país (CSV con ≥ 1 fila de CO, CL y PE), revisar hreflang en 20 URLs con 0 errores de checkHreflang, y PR con el arreglo de visa (C2) con npx vitest run del archivo en verde y humo 390/1366 verde. Evidencia: salida de terminal de vitest, checkHreflang y smoke. Tope: 20 turnos.`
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
