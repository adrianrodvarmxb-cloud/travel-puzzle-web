# Evidencia de cobro real con Stripe (corte 18-12-2026)

Pedido del PO (18-12-2026 00:22 UTC): «verifica que el checkout está en modo real, que no hay ningún pago real previo en producción y documenta la evidencia en docs/».

## Definición vigente (verificación SEGURO)
- Modo real: ya probado el **10-12-2026** con sesión `cs_live_` (experiencia `tp-prueba-cobro`, MXN 14, SOL-20261210-E180: retenida 14:30 CDMX por el webhook en vivo y liberada desde /admin/solicitudes 14:42 CDMX).
- Tangol: el PO definió el **6-12-2026** (REQ-11149) que «se retiene unos segundos y en ese mismo momento se hace la reserva y se cobra»; sustituye a la G1 de `gates-ficha-unica-2026-11.md` (14-11). Probado en producción el **12-12-2026**: SOL-20261212-106D → Tangol OX2528 confirmada y Stripe cobró MXN 308 solo; cancelada en Tangol el mismo día (corrida 49006102719). No hace falta otra decisión sobre «cobrar al momento o retener».

## Pagos reales previos en producción
Hay dos, ambos del PO y de prueba: SOL-20261210-E180 (liberada) y SOL-20261212-106D (MXN 308, cancelada en Tangol). La devolución de los 308 sigue pendiente del PO en /admin/solicitudes (fila E-01 del libro único). La lectura directa de la tabla `Payment` en D1 la bloquea el modo automático: **NO VERIFICADO** hoy contra la base.

## Producción (curl, 18-12-2026 00:40 UTC)
- `/viajes/peru/chullpas-de-sillustani-iwp-pe-t01-029` → 301 a `/destinos/pe/puno/chullpas-de-sillustani-iwp-pe-t01-029` (200), con «Solicita tu reserva» y sin «aprox.».
- `/destinos/ar/el-calafate/minitrekking-glaciar-perito-moreno` (Tangol) → 200, con `href="/reservar/…"` y sin aviso de retención (REQ-11149).

## Qué falta
- Una prueba nueva con retención de USD 32 en la ficha de Chullpas solo si el PO la pide: el modo real ya está probado dos veces.
