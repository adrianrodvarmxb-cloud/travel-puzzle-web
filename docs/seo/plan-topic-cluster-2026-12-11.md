# Plan (do-plan) · Topic cluster para blog y sitio · 11 dic 2026 · REQ-11268

Pedido del PO (11 dic 2026), al aplicar la skill `estrategia-topic-cluster`: «también esto para blog y página web para posicionarnos con autoridad en Google».
Frente: issue #1119. Mapa de pilares y clústeres: `docs/seo/mapa-clusteres.md`. Base que ya existe: `docs/blog/plan-blog-diario.md` (6 nov) y `docs/gates-blog-diario-2026-11-06.md`.
Regla aplicada para decidir sin preguntar (PO, 10 dic): «como los referentes» (Civitatis, GetYourGuide, Viator): cada país o ciudad del catálogo tiene su página comercial y una guía editorial que se enlazan entre sí. Solo se le pregunta al PO lo que no se resuelve así (accesos, datos propios, firmas).

## 0. Auditoría de lo que hay (main `b0b93b8`)
| Pieza de la skill | Estado hoy | Evidencia |
|---|---|---|
| Pilares | 5 activos (Europa, China, Perú, Colombia, CDMX) y free tours bloqueado | `src/blog/lib/pillars.ts` |
| Clústeres | Calendario v1 de 60 IDs; **25 publicados** del 7 nov al 11 dic. Al ritmo de 8 cada 10 días (los free siguen bloqueados), los 23 de pago que quedan se acaban hacia el **9 ene 2027** | `src/blog/content/diario.json`, `docs/blog/calendario.md` |
| Término único y canibalización | Lo revisa el validador (Jaccard ≥ 0.75) | REQ-970, `src/blog/lib/terms.ts` |
| Página pilar | Solo lista tarjetas de artículos. **No es guía**: sin texto propio, sin tabla de contenidos, sin enlace a las guías de ciudad | `src/app/blog/[pilar]/page.tsx` |
| Artículo AIO | Respuesta primero («En breve»), H2 en pregunta, tabla, fuentes, enlace al pilar y hermanos verificado | `src/blog/lib/diario.ts`, `registry.linkProblems` |
| Navegación | «En esta página», anterior/siguiente, hermanos, «Explora por destino», filtros por pilar en /blog | `ArticleView.tsx`, `src/app/blog/page.tsx` |
| JSON-LD | BlogPosting + autor + Organization + BreadcrumbList | `src/blog/lib/seo.ts` |
| Compartir | WhatsApp, Facebook y LinkedIn con UTM `utm_medium=social&utm_campaign=blog` | `shareLinks` en `seo.ts` |
| **Sitio → blog** | Home, `/destinos/{pais}` y `/destinos/{pais}/{ciudad}` **no enlazan** al blog ni al pilar (solo el pie). Google no ve la relación entre la página comercial y su guía | `grep blog src/app/destinos src/components/home` |
| Guías de ciudad | Se publican a diario (`/guias`, `CityGuideView`) pero ni el pilar ni los artículos las enlazan | `src/destinations/guias.ts` |
| GA4 | **No hay GA4** en el sitio (ni `gtag` ni `content_group`) | `grep gtag src` |
| LinkedIn propio | `SOCIAL_LINKEDIN_ENABLED="false"`; publicación automática en el PR #1070 | `wrangler.jsonc` |
| E-E-A-T | El agente tiene **prohibidos** minicaso y citas (G gate del 6 nov): no hay material del cliente | `docs/gates-blog-diario-2026-11-06.md` |
| Checklist de publicación | No existe `docs/blog/checklist-publicacion.md` | — |
| Variables del Worker | **En el tope de 128**: nada de lo de abajo agrega banderas nuevas | memoria `cloudflare-worker-limites` |

## 1. Pilares (hubs)
- Se conservan los 5 activos y se suman **5 con evidencia de búsqueda e inventario publicado**: Argentina, Brasil, Chile, Ecuador y Caribe mexicano (detalle y evidencia en el mapa).
- **Pilar del blog = país** (como Civitatis «Viajar a X»); **hub del sitio = `/destinos/{pais}`**. Son pareja: la página comercial vende, el pilar del blog explica, y cada uno enlaza al otro.
- Un pilar nuevo solo se pinta cuando tiene al menos un artículo publicado (ya es así: sin artículos da 404).
- Fase 2, sin fecha: Turquía, Egipto, Marruecos, Japón, India, Jordania. Hay búsqueda, pero falta inventario con costo o acuerdo firmado; el copy solo promete lo que hay en producción.
- Cobertura: los 10 pilares tienen o tendrán artículos; free tours se encendió el 23-12-2026 (REQ-12050, REQ-12100).

## 2. Clúster (spokes)
- 15 a 17 ideas por pilar en el mapa (Europa 27), priorizando intención de decidir («cuánto cuesta», «requisitos», «presupuesto», «itinerario») y de contratar («excursiones desde», «tour a»).
- **Calendario v2:** al firmar el Gate A, los IDs `N` entran a `src/blog/content/calendario.ts` y `docs/blog/calendario.md` (el test REQ-961 exige que coincidan), intercalados para que ningún pilar pase más de 10 días sin entrada: 1 Europa, 1 Sudamérica nueva, 1 de los activos, 1 Caribe mexicano o CDMX, y así.
- Canibalización: los 12 choques detectados ya tienen su diferencia escrita en el mapa; antes de cargar, el validador corre contra los 85 términos existentes y lo que rechace queda en reserva.

## 3. Página pilar (el cambio con más peso para la autoridad)
Hoy el pilar es una lista; Google lo trata como página delgada. Pasa a ser **guía completa** con datos del sistema:
1. **Respuesta primero** (2 a 3 frases) y **tabla de contenidos**.
2. 5 a 7 secciones evergreen con H2 en pregunta: requisitos, cuánto cuesta, cuándo ir, cómo moverse, qué ciudades, qué experiencias reservar. Texto propio con fuentes enlazadas (mismo validador del agente diario: dato con fuente, cero inventos, cero «FREETOUR»).
3. **«Artículos de esta guía»**: cada artículo con título enlazado y resumen de 2 a 3 frases **generado de `summary`/`enBreve`**, agrupado por subtema. Se actualiza solo al publicar.
4. **«Guías de ciudad»** del país (las de `/guias`) y **«Experiencias con costo»** del país (primero lo con costo, REQ-11218), desde los datos del catálogo.
5. JSON-LD: `CollectionPage` + `ItemList` de los artículos + `BreadcrumbList`.
- El texto evergreen de cada pilar lo escribe el agente con el método del blog y entra por PR **sin** el merge automático del agente diario: es contenido escrito a mano y, por la G3 del gate del 6 nov, necesita el OK de Adri y Claudia (Gate C).

## 4. Artículo de clúster (AIO)
Ya cumple los 6 puntos. Dos ajustes:
- El validador exige además **1 enlace en el texto a la página comercial de la ciudad** cuando el término nombra una ciudad del catálogo (hoy basta el pilar y un hermano).
- El agente diario lee el calendario v2; no cambia su prompt salvo la lista de pilares.

## 5. Navegación y enlaces del sitio (la parte «página web»)
Ya existe en el blog: «← Todos los artículos», «En esta página», hermanos, anterior/siguiente, «Explora por destino», filtros. Se agrega del lado del sitio, generado desde los datos y oculto si no hay artículos (sin banderas nuevas):
- **Home:** bloque «Del blog» con los 3 artículos más recientes.
- **`/destinos/{pais}`:** «Guía para viajar a {país}» → pilar del blog + 3 artículos del pilar.
- **`/destinos/{pais}/{ciudad}`:** «Del blog» con los artículos cuya página del catálogo es esa ciudad (el calendario ya trae esa columna) + la guía de la ciudad.
- **Guías de ciudad (`CityGuideView`):** enlace al pilar de su país.
- **Ficha de experiencia:** sin cambios (no se carga más la ficha).
- Sitelinks (skill `sitelinks-google`): el menú ya tiene Destinos y Blog; no se crean páginas de primer nivel nuevas.

## 6. LinkedIn
- Botón «Compartir en LinkedIn» arriba y al final con UTM: **CUMPLIDO** (`shareLinks`). Falta el evento GA4 `share_linkedin` → depende del Gate D.
- «Síguenos en LinkedIn» y `sameAs`: siguen tras `SOCIAL_LINKEDIN_ENABLED="false"` hasta tener la URL real de la página de empresa (PR #1070). Nunca un enlace vacío.
- Publicación cruzada: la lleva el frente de LinkedIn (PR #1070); este plan solo exige que cada artículo tenga su resumen corto (`enBreve`), que ya existe.

## 7. E-E-A-T (paso humano)
- **BLOQUEADO** para el agente diario por el gate del 6 nov: sin material del cliente, no hay minicaso ni citas.
- Para desbloquearlo: **entrevista de 45 min con Adri y Claudia** (guía en `docs/blog/guia-entrevista.md`). Cada dato sale con fuente, periodo y clasificación «publicable / solo contexto / no usar» y se guarda en `src/blog/content/eeat.ts` (nuevo, solo datos aprobados). El agente solo puede usar los marcados «publicable».
- Mientras no exista, los bloques E-E-A-T no se muestran (así es hoy).
- Lo que sí suma autoridad sin datos propios y se hace ya: autor con página (`/nosotros`, PR #324) y RNT visible (`legal/rnt/`), que Google lee como señal de empresa real.

## 8. Medición y rutina
- **GA4: BLOQUEADO** (Gate D). No hay GA4 en el sitio. El ID de medición es público, así que va como constante en el código (no gasta variable del Worker); falta que Adri cree la propiedad y comparta el ID. Con él: `content_group` = pilar en artículos, pilares y `/destinos/{pais}`, y evento `share_linkedin`.
- **Search Console: TAREA-PO.** Verificar que el dominio esté dado de alta y que el índice de sitemaps esté enviado; desde la nube no hay acceso. IndexNow ya avisa a Bing y Yandex (REQ-586).
- `docs/blog/checklist-publicacion.md`: nuevo (en este PR).
- **Revisión a 90 días: 5 feb 2027** (90 días después del primer artículo, 7 nov). Qué pilares y artículos traen tráfico y prospectos (WhatsApp de Mila con origen blog) antes de escalar a la fase 2.

## Estructura de carpetas (PR 2 y 3; este PR 1 solo trae documentos)
```
docs/seo/plan-topic-cluster-2026-12-11.md   este plan                         (PR 1)
docs/seo/mapa-clusteres.md                  pilares, clústeres, canibalización (PR 1)
docs/blog/checklist-publicacion.md          rutina de publicación             (PR 1)
docs/blog/guia-entrevista.md                entrevista E-E-A-T                (PR 1)
src/blog/lib/pillars.ts                     + 5 pilares                        (PR 2)
src/blog/content/calendario.ts              calendario v2                      (PR 2)
src/blog/lib/pillar-guide.ts (+ .test)      modelo puro de la página pilar     (PR 3)
src/blog/content/pilares/*.ts               texto evergreen por pilar          (PR 3, Gate C)
src/blog/lib/related.ts (+ .test)           artículos por país y ciudad (puro) (PR 3)
src/components/blog/FromBlog.tsx            bloque «Del blog» reutilizable     (PR 3)
```
Archivos que cambian en el PR 3: `src/app/blog/[pilar]/page.tsx`, `src/app/page.tsx`, `src/app/destinos/[pais]/page.tsx`, `src/app/destinos/[pais]/[ciudad]/page.tsx`, `CityGuideView.tsx`. Nada se borra.

## Unit tests (rojo → verde, `npx vitest run <archivo>`)
- `pillars.test.ts`: REQ-11268 los 10 pilares tienen término único y página comercial que existe.
- `calendario.test.ts` (existente): v2 = docs; ningún pilar pasa más de 10 días sin entrada.
- `terms.test.ts` (existente): los IDs nuevos no chocan con los 85 términos.
- `pillar-guide.test.ts`: resumen de 2 a 3 frases desde los datos; sin artículos, sin bloque; orden con costo primero.
- `related.test.ts`: artículos por país y por ciudad; vacío = no pinta.

## SOLID
`FromBlog` recibe tarjetas ya calculadas (`PostCardModel[]`) y un título: una responsabilidad, props chicas, se reutiliza en home, país y ciudad (OCP por composición). La lógica (qué artículos van) vive en `src/blog/lib/related.ts`, pura; las páginas solo la llaman (DIP).

## Gates
| Gate | Qué decide | Cómo lo resolví | Firma |
|---|---|---|---|
| A | Pilares nuevos y calendario v2 | Decidido por la regla de referentes y la evidencia; se implementa en el PR 2 salvo que el PO diga lo contrario | autopilot (regla del 10 dic) |
| B | Enlaces del sitio al blog (home, país, ciudad) y pilar como guía | Igual que Civitatis/GYG; sin banderas nuevas; humo 390/1366 | autopilot |
| C | Texto evergreen de cada pilar (escrito a mano) | Lo exige la G3 del gate del 6 nov | [ ] Adri y Claudia, pilar por pilar |
| D | GA4 y Search Console | Necesita acceso del PO | [ ] PO: ID de GA4 y confirmar Search Console |
| E | Entrevista E-E-A-T (45 min) | Necesita a Adri y Claudia | [ ] PO: fecha |

## Plan de regreso
Cada PR se revierte solo. El calendario v2 se puede regresar al v1 revirtiendo el PR 2 sin tocar lo publicado; los bloques «Del blog» desaparecen solos si no hay artículos.
