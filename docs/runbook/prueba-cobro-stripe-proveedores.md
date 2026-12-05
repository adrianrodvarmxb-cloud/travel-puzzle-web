# Prueba real de cobro con Stripe: viaje de agencia y viaje propio (REQ-1324)

PO, 11 nov 2026: «las pruebas con freetour ya se hicieron… las que faltan son las de tour de otros proveedores y propios con nuestro Stripe».
Flujo en producción (REQ-159, REQ-115, REQ-116): solicitud desde la ficha → enlace de pago desde el gestor → Stripe Checkout → webhook → reembolso.
Requisitos: `STRIPE_ENABLED="true"` (ya está en main), cuenta ADMIN del gestor y la tarjeta del PO. Nada de esto lo puede hacer un agente: el pago y el gestor piden la sesión y la tarjeta del PO.

## Prueba 1: viaje de agencia (otro proveedor)
Ficha propuesta: https://travelpuzzle.com.mx/viajes/peru/chullpas-de-sillustani-iwp-pe-t01-029 (Inca World).
1. En la ficha, enviar la solicitud con datos del PO (nombre «Prueba TP», tu correo). Anotar la referencia que muestra la confirmación.
2. Revisar que llegue el correo de Travel Puzzle de la solicitud.
3. En `/admin/solicitudes`, abrir esa solicitud → «Enlace de pago»: monto **10**, moneda **MXN**, tipo **anticipo**.
4. Revisar que llegue el correo con el enlace. Abrirlo a 390 px (celular): Stripe Checkout muestra «$10.00 MXN» y el título del viaje.
5. Pagar con tu tarjeta.
6. Verificar: Stripe → Pagos muestra el cobro en «Exitoso»; la solicitud en el gestor queda como pagada (webhook); llega el correo de pago recibido.
7. Reembolsar en Stripe (Pagos → el cobro → Reembolsar, total). Verificar en Stripe «Reembolsado».

## Prueba 2: viaje propio (Travel Puzzle)
Ficha: cualquier viaje propio publicado de `/sitemap-viajes.xml` o de /tours con proveedor Travel Puzzle. Mismos pasos 1–7, tipo **total**.

## Prueba 3 (opcional): en dólares
Repetir el paso 3 con monto **1**, moneda **USD**: el enlace debe cobrar en MXN = 1 × FIX de Banxico × 1.03, redondeado hacia arriba (REQ-115).

## Qué anotar (pegar en el tablero, REQ-1324)
| Prueba | Referencia | Correo de solicitud | Correo con enlace | Pago en Stripe | Solicitud pagada en gestor | Reembolso |
|---|---|---|---|---|---|---|
| 1 agencia | | | | | | |
| 2 propio | | | | | | |

Si un paso falla: no repetir el cobro; anotar el paso, la hora y la captura, y abrir INC-### con esos datos.

## Prueba automática en MODO DE PRUEBAS (REQ-11081; firma 2 del PO, 5-12-2026; destraba REQ-10986)
No necesita la sesión del PO ni su tarjeta. La corre el workflow **«Prueba de cobro Stripe (modo pruebas)»** (`.github/workflows/prueba-cobro-stripe.yml`, a mano desde Actions).
1. Requisitos: `PRUEBA_COBRO_ON="true"` en `wrangler.jsonc` (solo mientras se corre; regreso `"false"`) y el secreto **`PRUEBA_COBRO_TOKEN`** (mínimo 24 caracteres, el mismo valor) cargado por el PO en Cloudflare (Worker travel-puzzle-web → Secrets) y en GitHub (Settings → Secrets and variables → Actions → Secrets). La llave de Stripe cargada en Cloudflare debe ser la de prueba (`sk_test_`); el script no la ve: deduce el modo por la sesión.
2. Pasos del script (`src/scripts/prueba-cobro-stripe.ts`): crear solicitud «Prueba TP» (correo del equipo, marcada «no atender») + enlace de $10 MXN anticipo → si la sesión no es `cs_test_` **se detiene sin pagar** (salida 2) → Checkout a 390 y 1366 px con capturas → pago con 4242 → espera el webhook (pago y solicitud «paid», hasta 2 min) → reembolso por la ruta interna → verifica «refunded».
3. Evidencia: `tmp/prueba-cobro/reporte.md` y capturas en el resumen y el artefacto del run. Pegar el resultado en la tabla de arriba y en STATUS.md.
4. Si sale ROJO en el paso 4 (webhook): revisar en Stripe (modo pruebas) que el endpoint apunte a `https://travelpuzzle.com.mx/api/stripe/webhook` y que `STRIPE_WEBHOOK_SECRET` sea el de prueba; el cobro de prueba se reembolsa desde el panel de Stripe (modo pruebas).
5. VERDE → la constructora enciende `STRIPE_HOLD_ENABLED` y `CART_PAYMENTS_ENABLED`, una por PR con humo entre ellas (orden D del PO). La prueba REAL con la tarjeta del PO sigue PENDIENTE.
