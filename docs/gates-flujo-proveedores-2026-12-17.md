# Gate firmado: flujo de 8 pasos con proveedores (17-12-2026)

**Firma del PO:** Adri eligió «Sí, apruebo» en la tarjeta «¿Apruebas el flujo de 8 pasos para retomar el contacto con proveedores?» (chat del proyecto, 17-12-2026 23:19 UTC, 17:19 CDMX). Con esa firma se levanta el ALTO TOTAL del 17-12-2026 17:08 CDMX (REQ-11484, PR #1383).

**Desde ahora:** se retoma un proveedor a la vez y cada correo cumple los 8 pasos del candado. Texto completo en el Proyecto: `agente-convenios/flujo-proveedores-para-firma.md` y `agente-convenios/candado-proveedor.md`. En código: REQ-11457, PR #1382.

1. **API primero y hilo completo.** Lo PRIMERO en toda revisión de proveedor es verificar o preguntar si tiene API; se prioriza la integración por API (regla del PO, 17-12-2026 17:34 CDMX: «siempre preguntar primero por API»). Se leen todos los correos del proveedor con cuerpo y adjuntos. Antes del PRIMER correo se hace la exploración inicial de todo su historial en las 3 cuentas, y queda como evidencia en `agente-convenios/exploracion/<proveedor>.md`.
2. **Archivo de proveedores.** Cada correo, enviado o recibido, desde el primer contacto:
   - su cuerpo se resume con fecha, remitente y Message-ID en el expediente y en la bitácora;
   - sus adjuntos se suben a la bóveda;
   - se cierra lo que el tablero marca «antes de enviar».
3. **Investigación del proveedor** (debida diligencia), incluida su API (documentación, sandbox, quién la da).
4. **Consulta Legal desde la v1.** Lleva dictamen con 0 puntos abiertos y Word con control de cambios, conservando el formato. Si el proveedor tiene API, el acuerdo lleva cláusula de operación por API (acceso de sandbox y producción, reservas y cancelaciones por API).
5. **Idioma** = el del hilo.
6. **Mila desde comercial@**, con su firma y copia a Adri y a Claudia.
7. **Responde** lo último del proveedor y los pendientes de ambos lados.
8. **Antes de preguntar al PO** se revisa lo firmado, los correos, la memoria y los gates, y los referentes. Al enviar, el correo se asienta en el mismo momento en expediente, bitácora, hoja de método, tablero, libro único y bóveda.

Si falta un paso, el correo no sale.
