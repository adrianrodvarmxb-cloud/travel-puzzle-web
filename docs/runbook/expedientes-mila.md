# Runbook · Expedientes de proveedor para Mila (REQ-11296)

Decisión del PO (11-12-2026): Mila «también debe usar la información del Archivo de proveedores y actualizarlo cada vez que toque un proveedor».

## Dónde vive cada cosa

| Qué | Dónde | Quién escribe |
|---|---|---|
| Expediente vigente (fuente de verdad) | Proyecto de Claude, `proveedores/<slug>-expediente-<fecha>.md`, y la bóveda | La tarea diaria «Expedientes de proveedor al día» |
| Copia que lee Mila | R2 privado `travel-puzzle-raw` (binding del archivo crudo), `proveedores/expedientes/<slug>.md` | Solo la ruta `PUT …/expediente` |
| Bitácora de Mila (solo agregar) | R2 privado, `proveedores/expedientes/<slug>.bitacora.md` | Mila, cada vez que toca al proveedor |

`<slug>` es el id del proveedor en el sistema (`exotic-escapes`, `tangol`, `fantastica-china`…): minúsculas, números y guiones.

Mila anota una línea `- fecha · fuente · resumen` cuando:
- recibe un correo del proveedor (fuente: Message-ID),
- crea un borrador (fuente: código `B-…`),
- un borrador sale, aprobado por el PO o a su hora (fuente: `B-…` y Message-ID),
- el PO cancela un borrador, desde el panel o con «no B-…» (fuente: `B-…`).

El resumen nunca lleva el cuerpo del correo. Si trae montos, cuentas, datos fiscales, netos o comisión, se guarda como «(resumen omitido: …)», con las mismas reglas de `revisarSeguimiento`/`sinMontos` (REQ-11251).

Con la copia en R2, el aviso «Lo que revisé» que recibe el PO cita del expediente los pendientes abiertos de la §10, lo que el proveedor ya entregó (§8 y §11), el contacto, las copias, el idioma, la última entrada de la §12 y lo último que anotó Mila. Si el expediente no está en R2 o R2 no responde, el seguimiento sigue como hoy y el aviso lo dice.

Todo esto funciona solo con `PROVEEDORES_MILA_ON = "true"`. No hay variables ni bindings nuevos.

## Autenticación

Las dos rutas aceptan `Authorization: Bearer <CRON_SECRET>`, el mismo patrón de las rutas cron (comparación en tiempo constante), o una sesión ADMIN del sitio. El valor del secreto lo tiene el PO en Cloudflare y nunca se escribe en el chat, en el Proyecto ni en el repo. La tarea lo lee de su propio almacén de secretos.

## Orden de la tarea diaria «Expedientes de proveedor al día»

Hazlo con cada proveedor que tenga expediente, en este orden:

1. **Bajar la bitácora ANTES de editar:**
   ```
   GET https://travelpuzzle.com.mx/api/admin/proveedores/<slug>/bitacora?desde=<ISO de la última corrida>
   ```
   Respuesta: `{ ok, slug, desde, entradas: [{ fecha, fuente, resumen }] }`. Cada entrada nueva va a la §12 del expediente y a `proveedores/historial-de-cambios.md` (fecha CDMX · proveedor · sección · qué cambió · fuente · REQ-11296). Si cambia un pendiente, también va a la §10. Guarda en el Proyecto la fecha de esta corrida para usarla como el `desde` de la siguiente.
2. **Editar el expediente** en el Proyecto y en la bóveda, como siempre (correos, adjuntos y decisiones del PO, con fuente y fecha).
3. **Subir DESPUÉS de editar** el .md completo, tal cual, como cuerpo de la petición:
   ```
   PUT https://travelpuzzle.com.mx/api/admin/proveedores/<slug>/expediente
   Content-Type: text/markdown
   ```
   Respuesta `200 { ok, slug, bytes }`. Con `400` el slug o el texto no sirven (falta el título `#` o las secciones `##`, o pasa de 512 KB). Con `409` la bandera está apagada. Con `502` o `503`, R2 no está disponible: se reintenta en la siguiente corrida y no se detiene la tarea.

## Lo que nunca se hace

- No se sube a R2 nada que no sea el expediente: ni adjuntos ni PDF firmados.
- El expediente nunca lleva claves, tokens ni números de cuenta (regla 5 de la plantilla). R2 es privado, pero la regla no cambia.
- Nada de esto va al repo: el repo es público. Aquí solo vive el código y un expediente de ejemplo inventado (`tests/fixtures/proveedores/expediente-ejemplo.md`).
- Frente a un cliente, Mila no usa esta copia. Solo se usa en el seguimiento a proveedores, para el PO.
- La bitácora nunca se reescribe ni se borra. Mila solo agrega líneas, y la tarea solo la lee.

## Plan de regreso

Revertir el PR. La revisión vuelve al contexto de REQ-11156 y los objetos de R2 quedan sin uso, sin efecto en el sitio. Para apagar solo esta parte sin revertir, basta con no subir expedientes: sin copia en R2, Mila sigue como hoy.
