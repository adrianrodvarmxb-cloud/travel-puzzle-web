# REQ-300 · Evidencia visual de la reserva por enlace (17-12-2026)

Reserva de PRUEBA en una base D1 local (nunca de cliente) y pasarela simulada en 127.0.0.1:4999.
Build de producción (`npx opennextjs-cloudflare build`) servido con `wrangler dev --local`.

Pasos:
1. `npx wrangler d1 migrations apply travel-puzzle --local`
2. `npx wrangler d1 execute travel-puzzle --local --file=docs/evidencias/REQ-300/seed.sql`
3. `node docs/evidencias/REQ-300/gateway-stub.mjs &`
4. `.dev.vars` local (no se sube): `GATEWAY_URL=http://127.0.0.1:4999`, `GATEWAY_SECRET` de prueba, `EDIT_ENABLED=true`, `AUTH_SECRET` local.
5. `npx opennextjs-cloudflare build && npx wrangler dev --local --port 8787`
6. `node docs/evidencias/REQ-300/capturas.cjs http://localhost:8787 <carpeta>` (Playwright, 390 y 1366, idioma es-MX).

Resultado: 8/8 páginas con 200, sin «Application error» y sin `pageerror`:
/reserva/{token} activa y cancelada, /reserva/{token}/modificar y /events/{id}, en 390 y 1366.
Un solo encabezado (el del home), pie del home y ayuda por la burbuja de WhatsApp.
El enlace abre la reserva sin iniciar sesión (como GetYourGuide y Viator).
Capturas en el Proyecto de Claude: `reserva-token-req300/`.
