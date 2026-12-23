# Regresar el sitio a la versión anterior (a mano) — REQ-222

Úsalo si travelpuzzle.com.mx muestra un error y el regreso automático del deploy no lo arregló
(el workflow «Publicar en Cloudflare» ya corre la prueba de humo en producción y hace `wrangler rollback` solo si falla).

## Opción A — Desde Cloudflare (2 minutos, sin código)
1. Entra a dash.cloudflare.com → **Workers & Pages** → **travel-puzzle-web**.
2. Abre la pestaña **Deployments**.
3. Busca la versión anterior a la que falló (la fecha y el mensaje «deploy <commit>» te dicen cuál es).
   Ojo: las versiones de los PR (alias `pr-###`) nunca tuvieron tráfico; no regreses a una de ellas.
4. En sus tres puntos (⋯) elige **Rollback** y confirma. La versión regresa con sus propios secretos (REQ-155).
5. Abre travelpuzzle.com.mx en el celular en modo incógnito: deben cargar el inicio y /tours.
6. Si tienes el repo a la mano, confírmalo con la prueba de humo: `npx tsx src/scripts/smoke.ts https://travelpuzzle.com.mx`.

## Opción B — Desde GitHub (si hay que quitar el cambio del código)
1. En github.com/adrianrodvarmxb-cloud/travel-puzzle-web → **Pull requests** → **Closed**, abre el PR que causó la falla.
2. Botón **Revert** → se crea un PR nuevo. Espera su prueba de humo en verde y haz **Merge** (el merge publica).
3. El deploy corre solo, con su prueba de humo antes y después de publicar. Espera a que termine en verde (pestaña **Actions**).
4. Nunca `git push --force` ni push directo a `main`: el revert va siempre por PR.

## Después de regresar
- Avisa a Claude con la hora y una captura; se abre `docs/incidentes/INC-###.md`.
- Para ver el error exacto: Cloudflare → travel-puzzle-web → **Logs** (Observability) → busca `client-error`
  (errores del navegador con ruta, stack y origen, REQ-221).
- Las banderas (BOOKINGS_ENABLED, TRANSPORT_ENABLED, etc.) se apagan con un PR que cambie `wrangler.jsonc`;
  nunca editando variables a mano en Cloudflare, porque el siguiente deploy las pisa.
- Si el deploy tenía migración de D1: el rollback del Worker NO regresa la base. Pide el plan antes de tocarla (candado).

## Restaurar la base D1 (REQ-12253). Nunca sobre producción sin el OK del PO
1. **Primero Time Travel** (30 días en plan de pago): `npx wrangler d1 time-travel info travel-puzzle --timestamp=<ISO>` y, con OK del PO, `time-travel restore travel-puzzle --bookmark=<marca>`. Sobrescribe la base.
2. **La exportación completa falla** porque el índice de búsqueda `TourSearch` es FTS5 (`cannot export databases with Virtual Tables`). Exporta solo datos, con un `--table` por cada tabla excepto `TourSearch*` y `d1_migrations`:
   `npx wrangler d1 export travel-puzzle --remote --no-schema --output tmp/datos.sql --table <T1> --table <T2> …`
   La lista sale de `SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite%' AND name NOT LIKE '_cf%' AND name NOT LIKE 'TourSearch%'`.
3. En una base nueva y vacía: `wrangler d1 migrations apply <base> --remote` y luego `wrangler d1 execute <base> --remote --file tmp/datos.sql`.
4. El índice de búsqueda queda vacío: se reconstruye con la sincronización del catálogo antes de apuntar el sitio a la base nueva.
5. `tmp/datos.sql` trae datos de clientes: no se sube al repo y se borra al terminar.

Ensayado el 23-12-2026 solo en copia local con datos inventados (55 tablas, 34 con fila, 0 diferencias). No ensayado: Time Travel, volumen real ni reconstrucción del índice.
