# Plan R3-3: cobro del carrito «Arma tu viaje» (do-plan, 20-12-2026)

Frente: R3-3 del traspaso del 20-12 (STATUS.md). Requisitos: REQ-107 (cobro por adaptador), REQ-11154 (el copy no promete retención donde no la hay), REQ-11499 (precio «Desde», con el 3 %). **Estado: Gate A FIRMADO por el PO (20-12-2026 01:07 CDMX).** Folio de código: REQ-11701.

## 1. Auditoría (qué hay hoy)
- `src/cart/lib/split.ts`: `splitByProvider`, `chargePart`, `ensurePaymentUrl` y `cancelPiece` son lógica pura con pruebas, pero **solo las llaman las pruebas**. El carrito no cobra.
- Banderas en producción (`wrangler.jsonc`, 20-12):
  - `CART_PAYMENTS_ENABLED="true"`, pero sin efecto sobre el carrito; hoy solo la leen el tablero y las garantías de la ficha de viajes.
  - `CART_ADD_ENABLED="mila-preview"`: en producción solo Mila arma el carrito. El cliente agrega piezas solo en preview.
  - `STRIPE_ENABLED` y `STRIPE_HOLD_ENABLED` en `"true"`.
- Ya existe, y está probado en modo real (`docs/evidencia-cobro-stripe-2026-12-18.md`):
  - La retención de Stripe de viajes propios (`/api/viajes/solicitud`): se retiene, el proveedor confirma y se cobra.
  - La de Tangol (REQ-11149): se retiene unos segundos, se reserva y se cobra.
  - El barrido horario de retenciones (`/api/cron/retenciones`): aviso del día 5 y liberación al vencer.
- La garantía «Opciones de pago» de la ficha de viajes (g4) sigue siendo cierta, porque `STRIPE_ENABLED` está encendida. No hay que corregir copy hoy.

## 2. Decisiones resueltas sin tarjeta (filtro «Antes de preguntarle al PO», REQ-11683)
1. **Quién cobra cada pieza.** Lo resuelve REQ-107, firmado el 5-11: «cada pieza se cobra por su adaptador».
   - Las piezas que cobra Travel Puzzle (viajes propios, Tangol, solicitudes) van juntas en **un solo pago de Stripe**.
   - Las que cobra el proveedor (FREETOUR con su `paymentUrl`, enlaces de afiliado, seguro) siguen con su enlace propio, como hoy.
2. **Tarjeta una sola vez y luego un toque por pieza.** Lo resuelve D15, firmado el 19-12 (`docs/auditorias/momentos-y-canales-complementos-2026-12-19.md`, línea 138): «tarjeta guardada con permiso explícito para pagar después en un toque, con aviso antes de cobrar (como Viator)». Es como lo hacen Viator y Klook.
   - **Primer pago:** el cliente pone su tarjeta una vez en Stripe Checkout, o usa Apple Pay, Google Pay o Link. Hay una casilla, sin marcar, que dice «Guardar mi tarjeta para pagar lo demás de mi viaje en un toque». Stripe guarda la tarjeta en su bóveda; Travel Puzzle nunca ve el número.
   - **Cada pieza después:** el botón dice «Pagar con tu tarjeta •••• 4242». Antes de cobrar se muestran el monto, quién opera y la política de cancelación. Un toque y listo. Si el banco pide verificar (3-D Secure), sale su ventana y nada más.
   - Sin la casilla marcada, cada pieza abre su pago normal.
3. **Retener o cobrar al momento.** Lo resuelven el modelo ya firmado (REQ-11149) y la regla de referentes del 10-12: **cada pieza lleva su propia retención** con la tarjeta guardada.
   - Se reserva con el proveedor y se cobra solo cuando confirma.
   - Si rechaza, esa retención se libera sola y las demás piezas no se tocan.
   - Tangol se retiene unos segundos y se cobra, como hoy.
   - Así no hay que esperar a que todas respondan para cobrar ninguna.
4. **Cancelar una pieza no toca las demás.** Lo resuelve REQ-107, con `cancelPiece`.

## 3. Lo que sí necesita la firma del PO
- **Gate A:** este plan, con sus olas.
- **Antes de encender:** Consulta Legal sobre guardar tarjetas (lo pide D15).
- **Gate B, al final:** encender el cobro real del carrito. Es cobro: tarjeta en su momento, con preview y Stripe de prueba en verde.

## 4. Olas (un PR cada una, en orden de dependencia)
1. **PR 1, lógica pura** (`src/cart/lib/cobro.ts`):
   - `planCobro(cart)` separa las piezas que cobra Travel Puzzle (tarjeta guardada o pago) de las que cobra el proveedor (sus enlaces).
   - `avisoAntesDeCobrar(pieza)`: monto, quién opera y política de cancelación.
   - `estadoPieza` decide entre retenida, cobrada o liberada.
2. **PR 2, Stripe** (`src/cart/cobro-deps.ts`):
   - El primer pago usa Checkout con `saved_payment_method_options[payment_method_save]=enabled`: Stripe muestra su propia casilla «guardar tarjeta», sin marcar, y solo la guarda si el cliente la marca (D15). La sesión crea el cliente de Stripe (`customer_creation=always`); las siguientes usan ese cliente y Stripe rellena la tarjeta guardada, así el pago queda en un toque en la página de Stripe (que también resuelve 3DS). Ajuste del 20-12-2026 tras leer la documentación de Stripe: con esa opción no hace falta `setup_future_usage`. Se arma con la misma retención de la ficha (`buildCheckoutParams`, opción `guardarTarjeta`), para que el webhook, el cobro al confirmar y el barrido de siempre atiendan cada pieza sin código nuevo.
   - Cada pieza después es una retención (`capture_method=manual`) con la tarjeta guardada. Reusa el cliente de Stripe de las retenciones. Va tras la bandera nueva **`CART_CHECKOUT_ON` en `"false"`**, porque `CART_PAYMENTS_ENABLED` ya está en `"true"` y no se puede usar para algo nuevo sin encenderlo de hecho.
3. **PR 3, al retener:**
   - El webhook reserva cada pieza con su flujo actual: solicitud de viaje o compra de Tangol.
   - Cada pieza se cobra cuando su proveedor confirma; el barrido horario libera las que vencen.
   - Avisos al cliente con los correos que ya existen.
   - PR 3a (20-12-2026): `createPaymentLink` pasa `guardarTarjeta` a la sesión y el webhook de retención lee el cliente de Stripe (`customer`).
   - PR 3b: guardar el cliente de Stripe en la cuenta (`User.stripeCustomerId`, migración con `folio.ts migracion`). **Regla de seguridad:** la sesión solo lleva `customer` (tarjeta rellenada) para una cuenta con sesión iniciada y correo verificado; con un correo escrito a mano nunca, porque cualquiera podría pagar con la tarjeta de otro. Sin cuenta, el pago es el normal con la casilla.
4. **PR 4, botones del carrito**, tras `CART_CHECKOUT_ON`: «Pagar» la primera vez y «Pagar con tu tarjeta •••• 1234» después, con su aviso antes de cobrar y la opción «Quitar mi tarjeta guardada».
   - Desglose por pieza, con quién cobra y su política de cancelación.
   - Texto de retención solo si hay piezas bajo confirmación (REQ-11154). Precio «Desde» con el 3 % (REQ-11499).
   - Prueba en preview con Stripe de prueba, humo 390/1366 y capturas.

## 5. Estructura de carpetas
No cambia la estructura. Archivos nuevos: `src/cart/lib/cobro.ts` y su prueba, `src/cart/cobro-deps.ts` y una ruta `src/app/api/arma-tu-viaje/pagar/route.ts`. El webhook existente suma un caso.

## 6. Pruebas unitarias (primero, rojo → verde)
- `npx vitest run src/cart/lib/cobro.test.ts`. Casos:
  - Carrito mixto: Travel Puzzle con FREETOUR y un enlace de afiliado.
  - Sin la casilla, no se guarda nada.
  - Con tarjeta guardada, cada pieza tiene su propia retención: una rechazada se libera y las otras siguen.
  - El aviso antes de cobrar trae monto, quién opera y política.
  - Pieza sin respuesta al día 5.
  - Monedas distintas: un pago por moneda o conversión. Se decide con lo que hoy cobra Stripe en MXN; ver §7.
- `src/cart/lib/split.test.ts` sigue igual.

## 7. Riesgos y abiertos
- Las monedas de las piezas (USD de Tangol, EUR, MXN) hoy se cobran en MXN con el tipo de cambio del día (`loadFx`). El carrito usa el mismo convertidor de la ficha; no se inventa otro.
- La retención de Stripe dura 7 días. Una solicitud que tarde más se libera, igual que hoy en la ficha.
- SOLID: lógica pura en `lib/`, dependencias por parámetro y un componente por responsabilidad (resumen, desglose, botón).

## Firma
- Gate A (plan): **FIRMADO** por el PO, 20-12-2026 01:07 CDMX. Tarjeta: «Sí, firmo (Recomendado)». Antes pidió, literal: «explixame bien y asegura ñoq que propuiste de que solo s eponga tarjeta una vez y luego s epage en un clic cada cosa del caarrito o lago asi».
