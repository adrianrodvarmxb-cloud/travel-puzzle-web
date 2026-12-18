# Skill «sitio-catalogo-multiproveedor» aplicada a Travel Puzzle (18-12-2026)

Pedido de Adri (18-12-2026 16:15 UTC): «/sitio-catalogo-multiproveedor apñlicalo tambien». Frente #1445.
Lectura: el sitio ya se construyó con la versión de viajes de la skill (`docs/plan-primera-pieza.md`, 5 nov). La versión
general agrega una exigencia: cada regla vale **para todos los proveedores**, no solo para FREETOUR (regla M10 de CLAUDE.md).
Esta auditoría revisa eso contra el código de `origin/main` (34395a5).

## Cumplimiento por sección

| § | Regla | Estado | Evidencia |
|---|---|---|---|
| 1 | Rutas por jerarquía, hub del gancho, 301 | Cumple | `src/app/destinos/[pais]/[ciudad]/[slug]`, `src/app/la-primera-pieza` |
| 2 | Slug estable, homónimos, llave (proveedor, id externo) | Cumple | `destinations/lib/assign-slugs.ts` (FREETOUR y Tangol, `tangol/lib/cities.ts`); choques de id entre proveedores, REQ-11184 |
| 3 | Umbral de indexación (3, o 1 + guía de 300), 14 días, noindex sin robots | Cumple | `destinations/lib/indexing.ts` (REQ-089/090/1200) |
| 4 | Nombre real, quién opera, insignias con datos | Cumple (no reauditado hoy) | gates de ficha única y `cumplimiento-freetour` |
| 5 | Carrito: interruptor api/deeplink/asesor, adaptador por proveedor | Cumple | `cart/lib/switch.ts` (REQ-105), `cart/adapters/*`, `companions/lib/registry.ts` |
| 6 | Carrusel 3/4 tarjetas, categorías distintas, quién cobra | Cumple | `companions/lib/carousel.ts` (`MAX_CARDS`) |
| 7 | Comunicación por proveedor | Cumple por proveedor (FREETOUR, Tangol, Big Bus, Extime con su correo) | skills de cumplimiento y gates |
| 8 | Bots de IA en robots.txt, llms.txt | Cumple | `seo/lib/robots.ts` (REQ-103), `app/llms.txt` |
| 9 | Blindaje de la carga **por proveedor** | **Hueco en Big Bus y en la alerta** | ver abajo |
| 10 | Métricas con valor real en STATUS.md | **NO CUMPLIDO** | REQ-111: `ops/lib/metrics.ts` no lo usa ninguna ruta; la tabla de STATUS dice «sin medir» |

## §9 por proveedor

| Proveedor (modo) | Barrera de cordura | missing → removed | Hash / doble corrida | Alerta al PO |
|---|---|---|---|---|
| FREETOUR (api) | vacío y caída > 20 % (REQ-071) | 3 corridas (REQ-074) | `content-hash` (REQ-073) | abortos sí (REQ-11050); **26 h sin sync solo en logs → arreglado en este PR (REQ-078)** |
| Tangol (api, export diario) | tope de 80 % (REQ-10876) | 2 corridas, gate G-D2 firmado (REQ-10877) | cierre por presencia | tope avisa al PO (REQ-10876) |
| Big Bus (OCTO) | **solo vacío → arreglado en este PR: caída > 20 % de productos conserva el plan anterior (REQ-11578)** | no aplica (plan en R2, no escribe viajes) | copia exacta con versión (REQ-10763) | 4 intentos fallidos avisan (REQ-11051) |
| Extime (TourCMS) | no aplica: catálogo estático `tourcms/data/extime-tcms.json`, carga por PR | no aplica | no aplica | no aplica |
| Sin API (carga manual) | — | — | `ingest/lib/raw-hash.ts` | no revisado hoy |

## Lo que queda abierto (en orden)
1. REQ-111: conectar `ops/lib/metrics.ts` a un reporte con datos de producción (D1 `SyncRun`, slugs, ciudades) y llenar la tabla de STATUS.
2. REQ-078: registro de las reservas de prueba canceladas (la otra mitad del folio).
3. §9 sin API: revisar que la carga manual (`ingest/`) tenga barrera de cordura.
