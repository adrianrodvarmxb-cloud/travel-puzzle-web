# REQ-10642 + REQ-10604 · «Mi reserva» como los referentes (17-12-2026)

Pedido del PO (17-12-2026, tarjeta «Todo, también el idioma»): igualar «Mi reserva» a GetYourGuide, Viator y Civitatis.

Mismo método que `docs/evidencias/REQ-300/` (rama del PR de REQ-300): reserva de PRUEBA en D1 local, pasarela simulada
(`stub.mjs`, puerto 4999), build de producción con `npx opennextjs-cloudflare build` y `wrangler dev --local --port 8787`.

- `node capturas.cjs http://localhost:8787 <carpeta>`: activa, cancelada, modificar, evento y voucher en español;
  activa y voucher en inglés y francés (cookie `preferredLanguage`), a 390 y 1366.
- `node primera-visita.cjs http://localhost:8787 <carpeta>`: primera visita desde el correo, sin cookie y con el
  navegador en inglés: cuerpo y menú en inglés.

Resultado: 18 de 18 en 200, sin «Application error» y sin `pageerror`.

Nota: con `.next/` y `.open-next/` de un build local presentes, `npx tsc --noEmit` se queda sin pila (también en main);
en la CI corre antes del build y pasa. Sin esas carpetas: verde.
