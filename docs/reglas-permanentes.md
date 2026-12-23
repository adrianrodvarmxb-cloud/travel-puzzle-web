# Reglas permanentes (REQ-12229)

Para que el sitio siga creciendo con las mismas reglas. Cada regla automática tiene su prueba; `src/ops/reglas-permanentes.test.ts` falla el PR si la prueba desaparece o se desactiva. Regla nueva = fila nueva aquí, con su prueba. Lo que no se puede probar va a la revisión semanal.

| Regla | Prueba que la cuida |
|---|---|
| Proveedor sin alta no se muestra, reserva ni cobra | `src/proveedores/lib/publicacion.test.ts` |
| Correo a proveedor con los 15 pasos del candado | `src/proveedores/lib/candado-proveedor.test.ts` |
| Nada CUMPLIDO sin prueba o evidencia | `src/ops/requisitos-evidencia.test.ts` |
| Folios sin choques | `src/ops/lib/folios.test.ts` |
| Encabezados de seguridad | `src/ops/lib/security-headers.test.ts` |
| Informes de CSP | `src/ops/lib/csp-report.test.ts` |
| Prestadores de servicios en /terminos | `src/legal/lib/prestadores.test.ts` |
| Textos legales en todos los idiomas | `src/legal/lib/traducciones/traducciones.test.ts` |
| Catálogo único en mapa | `src/tours/lib/map-pins.test.ts` |

## Revisión semanal (lo que no se prueba en la suite)
Miércoles 10:17 CDMX, una sola tarea, un bloque por semana para que no se pisen:
1. Semana 1: seguridad y datos personales.
2. Semana 2: pago, respaldo y restauración, monitoreo e incidencias abiertas.
3. Semana 3: legal de consumidor, correo (SPF, DKIM, DMARC) y WhatsApp.
4. Semana 4: accesibilidad, velocidad y carga, proveedores (cuadre y huecos).
