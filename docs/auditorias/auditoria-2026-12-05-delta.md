# Auditoría delta travel-puzzle-web — Fase 1 (5 dic 2026)

Base: `origin/main` 3f29c726 (#902). Complementa la auditoría del 4-12 (`auditoria-2026-12-04.md`, REQ-11001…11059): no repite sus hallazgos; revisa su avance, el código nuevo desde da7ce36 (103 archivos) y lo que ese día quedó NO CUMPLIDO (graphify, Context7, PostHog, MCP Playwright). Frente #888.

Agentes: SEG = agent-skills:security-auditor · SES = esta sesión (curl, `gh`, MCP Cloudflare, MCP PostHog, Context7) · GRAPH = graphify (AST, 10,554 nodos, 270 comunidades, 0 ciclos) · PW = Playwright local (el MCP de Playwright no conectó: timeout de 30 s).

## P0 — secretos en el repo público

- Historial completo (785 commits, todas las ramas): 0 llaves de Stripe, Cloudflare, AWS, Google, GitHub, Slack, Anthropic, OpenAI, PostHog, Meta, Resend ni llaves privadas. Únicos positivos: marcadores de ejemplo en `.cursor/plans/travel-booking-platform-d773e1c1.plan.md` (commit 0704977c, `user:password@localhost`, `generate-random-secret-here`) y hashes `integrity` de `package-lock.json`. No hay nada que rotar.
- GitHub: secret scanning y push protection activos, 0 alertas abiertas.
- Siguen pendientes (ya registrados): teléfonos en `wrangler.jsonc` (REQ-11019), correos y comisiones de proveedores (REQ-11020), IDs de cuenta (REQ-11039).

## Estado de la auditoría del 4-12 (82 REQ, 11001…11082)

12 CUMPLIDO · 8 EN CURSO · 53 PENDIENTE · 4 REEMPLAZADO · 1 SIN VERIFICAR. La ola 1a (#899) está en main pero no llegó a producción por INC-033; los encabezados sí se ven en vivo. SEG encontró 11004, 11006 y 11024 incompletos (D03, D04, D05).

## Hallazgos nuevos

| # · REQ | Prioridad | Agente | Archivo | Qué pasa | Propuesta | Esf. |
|---|---|---|---|---|---|---|
| D00 · REQ-11082 (existente) | Crítico | SES | Cuenta de Cloudflare | **Producción caída ahora:** `/destinos`, `/tours`, país, ciudad, ficha y `/la-primera-pieza` en 500 a 1366 y 390; home y `/arma-tu-viaje` 200. La cuenta está en plan gratuito: R2 403 10042, D1 7500, deploys y rollback rechazados (10136). | PO: reactivar plan de pago de Workers/R2 en Billing (candado de pagos). Luego deploy de main con humo verde. | — |
| D07 · REQ-11095 | Crítico | SES | `src/ops/lib/`, workflows | Nadie supo del cambio de plan hasta que cayó el sitio. | Chequeo horario de plan, R2 y lecturas D1 (≥ 70 %) con aviso único al PO por Mila. | S |
| D01 · REQ-11089 | Alto | SEG | `src/payments/lib/prueba-cobro.ts:77`, `prueba-cobro-stripe.yml:12` | La prueba de cobro no exige `sk_test_` y apunta por defecto a producción: cargar la llave de prueba en producción deja los pagos reales en modo pruebas. | Exigir `sk_test_`; quitar la URL por defecto; correr solo contra vista previa. | S |
| D08 · REQ-11096 | Alto | SES | `src/catalog/`, `src/perf/` | El catálogo agota el tope diario de filas leídas de D1; no hay medición por ruta. | Presupuesto de `rows_read` por ruta con test; base para REQ-11002 (KV). | M |
| D02 · REQ-11090 | Medio | SEG | `src/scripts/prueba-cobro-stripe.ts:101,147` | Resumen y artefacto públicos con ids de pago y capturas con correo del equipo. | Solo semáforo; sin artefacto o `retention-days: 1`. | S |
| D03 · REQ-11091 | Medio | SEG | `src/lib/api/lib/public-proxy.ts:14` | Filtro del proxy FREETOUR con objetos anidados `z.unknown()` y `providerPhone`. | Esquemas estrictos anidados. | M |
| D09 · REQ-11097 | Medio | SES | PostHog / aviso de cookies | 0 eventos en 90 días, sin SDK; el aviso promete «sin analítica». | Decisión del PO: PostHog sin cookies (`persistence: 'memory'`) con embudo buscar → ficha → reservar → pagar, o seguir sin analítica. | S |
| D12 · REQ-11100 | Medio | SES | GitHub | 44 issues + 36 PR abiertos; ver triage abajo. | Firma del PO por grupo; cerrar sin borrar ramas. | S |
| D04 · REQ-11092 | Bajo | SEG | `src/proveedores/contacto.ts:20` | Bearer con `!==` (quedó fuera de REQ-11024). | `cronAutorizado()`. | S |
| D05 · REQ-11093 | Bajo | SEG | `src/ops/lib/security-headers.ts:13` | CSP report-only sin `report-uri` ni `script-src`: no observa nada. | Endpoint de reportes + `script-src` con nonce, en report-only. | M |
| D06 · REQ-11094 | Bajo | SEG | `src/app/api/reviews/moderate/route.ts:11` | Posible CSRF desde un subdominio same-site con sesión ADMIN. | Revisar `Origin`. | S |
| D10 · REQ-11098 | Bajo | SES | rutas de sitemap | `/sitemap.xml` da 404. | 301 a `/sitemap-index.xml`. | S |
| D11 · REQ-11099 | Bajo | SES | Ajustes de GitHub | Dependabot security updates y validity checks apagados. | Activarlos (OK del PO). | S |
| D13 · REQ-11101 | Bajo | SEG | `src/app/admin/resenas/page.tsx` | Restos sin efecto de REQ-11021 (`ok = true`, `exp = 0`, `adminLinkValid`). | Retirar u ocultar. | S |
| D14 · REQ-11102 | — | SES | `.gitignore` | `graphify-out/` no estaba ignorado. | Hecho en este PR. | S |

Context7: el código usa APIs vigentes de Next 15.5 (`middleware.ts`). Al subir a Next 16 (REQ-11045) hay que correr el codemod `middleware-to-proxy`, y `proxy` solo corre en runtime `nodejs`; se suma a la deuda de 11045, sin REQ nuevo.

Graphify (nodos dios): `useLanguage()` 133 aristas, `getPrisma()` 101, `Navbar()` 80, `classify()` 62, `contactFromEnv()` 58, `ToursPageClient()` 53. `getPrisma()` con 101 dependientes confirma el singleton de REQ-11009; `ToursPageClient` confirma REQ-11026.

## Capturas base (PW)

7 páginas × 1366/390 en `C:\repos\travel-puzzle-capturas\base-2026-12-05\` (fuera del repo). 0 `pageerror`. 10/14 en 500 por INC-033: el error boundary funciona («Estamos cargando muchos tours a la vez», con Reintentar). Hay que repetir la línea base cuando vuelva el plan de pago.

## Triage de issues y PR (para firma del PO, REQ-11100)

| Grupo | Elementos | Propuesta |
|---|---|---|
| Avisos automáticos de publicación | #582, #704, #789 (viejos), #887, #905 | Cerrar #582, #704, #789; #887 y #905 son de INC-032/033, cerrar al resolverlos |
| Fallos de agentes de contenido | #526 blog, #530 redes, #620 guías | Revisar tras INC-033 (D1 sin lecturas los hace fallar) |
| Guías diarias sin fusionar | PR #695, #797, #808, #825, #831, #863 | #825 y #831 se repiten (Cuenca, Rosario, San Luis): cerrar uno; el resto fusionar o cerrar |
| Mila y seguimientos a proveedores (duplicados) | #445, #679, PR #447, PR #838 | Unificar en #679 + PR #838 |
| Mapa de /tours (duplicados) | #512, #519 | Unificar |
| Tangol, frentes del 12–14 nov | #423, #426, #450, #453, #454, #455, #492, #531, #533 | Verificar contra STATUS y cerrar los cumplidos |
| Docs de requisitos viejos | PR #466, #516, #525, #540, #541, #557, #575 | Probablemente obsoletos frente a main; cerrar los firmados |
| Planes para firma | PR #150, #432, #446, #553, #730 | Siguen esperando firma del PO |
| Resueltos por esta auditoría | #407 (srcset → REQ-11013), #413 (caché de borde → REQ-11002) | Ligar al REQ y cerrar al cumplirse |
| Activos | #888, #855, #851, #846, #822, #818, #606, #602, #586, #549, #535, #534, #514, #501, #465, #463, #444, #439, #422, #418, #567; PR #898, #900 (en conflicto), #903, #904, #681, #665, #596, #517, #505, #468, #443, #433, #324, #753, #747 | Mantener; #900 requiere rebase |

## Olas propuestas (agregan los D al plan del 4-12)

| Ola | Contenido | Depende de |
|---|---|---|
| 0 | INC-033: PO reactiva el plan → deploy de main con humo verde → **REQ-11095** (alerta de plan/cuotas) | Pago del PO |
| 1c | Seguridad rápida: 11089, 11090, 11092, 11094, 11101 | Ola 0 |
| 1d | Completar ola 1a: 11091, 11093 | 1c |
| 2 | Sync (sin cambios: 11046…11059) | Ola 0 |
| 3 + 7 | Rendimiento: **11096** primero (medir lecturas D1), luego 11010…11042 y caché KV 11002 | 11096 |
| 4 | SEO: plan del 4-12 + 11098 | 3 |
| 5–6, 8 | Calidad, diseño, higiene: sin cambios | — |
| PO | 11097 (analítica), 11099 (Dependabot), 11100 (triage) | — |

## NO CUMPLIDO / no verificado en esta fase

- **Suite, tsc y cobertura:** no se corrieron (no hay `node_modules` en la copia local; la Fase 1 es de solo lectura). La última cifra registrada es 5,078/5,078 (4-12).
- **Revisión por agentes de código, rendimiento, diseño, a11y, pruebas y FREETOUR:** no se repitió. Sus hallazgos del 4-12 siguen vigentes y no hubo cambios de UI relevantes desde entonces; repetirlos ahora duplicaría REQ.
- **MCP de Playwright:** no conectó; se usó Playwright local.
- **PostHog:** sin datos para priorizar (D09).
