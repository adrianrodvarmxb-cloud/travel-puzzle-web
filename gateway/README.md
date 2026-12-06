# Pasarela de reservas (Namecheap)

> Tangol (REQ-1550, REQ-1551): la misma pasarela atiende `POST /tangol` con 5 lecturas (países, destinos, tours,
> detalles y tarifas) y sale por la misma IP. Variables opcionales en cPanel: `TANGOL_EMAIL` y `TANGOL_CLAVE`
> (las dos o ninguna; sin ellas `/tangol` responde 503 y Freetour sigue igual). Opcional `TANGOL_BASE_URL`.

Freetour solo acepta reservas desde la IP registrada del servidor de Namecheap.
El sitio (Cloudflare) firma cada petición y la manda aquí; la pasarela la valida
y la reenvía a Freetour. Solo permite 7 operaciones: crear, consultar, cancelar y
cambiar reserva, ver el evento para un cambio, crear pago y ver estado del pago.

## Seguridad
- Firma HMAC-SHA256 con `GATEWAY_SECRET` (el mismo en cPanel y en el sitio); vence en 5 minutos.
- Lista cerrada de operaciones con validación de datos; nada más pasa.
- El registro no guarda nombre, correo ni teléfono del cliente.
- Sin dependencias externas (solo Node).

## Robustez (nov 2026)
- **No arranca sin `FREETOUR_LOCAL_ADDRESS`** (debe ser una IP): sin ella Freetour rechaza sin avisar claro.
- **Sin reservas duplicadas:** el formulario manda un token por intento; la misma reserva repetida en 24 h
  (doble clic, reintento tras un error) recibe la primera respuesta sin volver a llamar a Freetour.
  REQ-11058: las respuestas buenas se guardan en `tmp/dedupe.json` (o `DEDUPE_FILE`) y sobreviven un reinicio
  de la app. Además, el sitio bloquea los traslapes (mismo correo y mismo horario con reserva activa).
- **Login con espera:** tras un login fallido espera 60 s antes de reintentar (evita bloqueos de la cuenta).
- **Registro con `errorMessage`** de Freetour, sin correos ni teléfonos.

## Activar en cPanel (una sola vez)
1. Subir la carpeta `gateway/` a `~/pasarela` en el servidor.
2. cPanel → **Setup Node.js App** → **Create Application**:
   - Node.js: 18 o más · Application root: `pasarela` · Application URL: `pasarela.travelpuzzle.com.mx` (subdominio que apunta al servidor; travelpuzzle.com.mx apunta a Vercel) · Startup file: `server.js`
3. Variables de entorno de la app: `GATEWAY_SECRET`, `FREETOUR_EMAIL`, `FREETOUR_PASSWORD`
   y `FREETOUR_LOCAL_ADDRESS=66.29.153.81` (obligatoria); opcional `FREETOUR_BASE_URL`.
4. **Start**. Probar: `https://pasarela.travelpuzzle.com.mx/health` → `{"ok":true}`.
5. En el sitio: `GATEWAY_URL=https://pasarela.travelpuzzle.com.mx` (en wrangler.jsonc) y el mismo `GATEWAY_SECRET`.

## Actualizar (REQ-11131)
El workflow «Pasarela a cPanel» (`.github/workflows/pasarela-cpanel.yml`) sube `gateway/` a `~/pasarela` por FTPS cada vez que
cambia en `main` (o a mano), reinicia la app con `tmp/restart.txt` y verifica que `/health` responda `{"ok":true,"version":"<commit>"}`.
Pide en GitHub Actions `PASARELA_FTP_HOST`, `PASARELA_FTP_USER` y `PASARELA_FTP_PASSWORD` (cuenta FTP con raíz en `~/pasarela`).
No sube pruebas, `.env`, `node_modules` ni `tmp/dedupe.json`; las variables de la app se quedan en cPanel.

## Pruebas
`npx vitest run gateway` (desde la raíz del repo).

Prueba contra Freetour desde cPanel (Run JS script): `npm run prueba` (consulta) o
`npm run prueba-completa` (reserva y cancela; usa `PRUEBA_EMAIL`, nunca un cliente real).
