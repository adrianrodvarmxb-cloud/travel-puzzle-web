# Consulta Legal: guardar la tarjeta del cliente para pagar después en un toque (D15)

Folio: REQ-11701 (R3-3). Fecha: 20-12-2026. Pide: Adri (PO). Estado: **por revisar**. No se enciende `CART_CHECKOUT_ON` sin la respuesta.

## Qué vamos a hacer
1. En el primer pago del carrito, la página de Stripe le muestra al cliente una casilla «guardar tarjeta para próximas compras», **sin marcar**. La tarjeta se guarda en Stripe, no en Travel Puzzle; nosotros solo vemos la marca y los últimos 4 dígitos.
2. Después, cada pieza del carrito (tour, traslado, actividad) se paga con un botón «Pagar con tu tarjeta •••• 1234». Antes de cobrar se le muestra al cliente el monto, quién opera el servicio y la política de cancelación, y él confirma en la página de Stripe.
3. Cada pieza se **retiene** (no se cobra) hasta que su proveedor confirma; si el proveedor la rechaza, se libera sin cargo.
4. El cliente puede quitar su tarjeta guardada cuando quiera.
5. Referentes: Viator, GetYourGuide y Klook guardan la tarjeta con permiso explícito y cobran con aviso previo.

## Preguntas para Legal
1. ¿La casilla sin marcar de Stripe y el aviso antes de cada cobro bastan como consentimiento expreso (LFPC, NOM-247-SE-2021 de comercio electrónico)?
2. ¿Qué hay que agregar al **Aviso de privacidad** (LFPDPPP 2025): finalidad «guardar el medio de pago para compras futuras», el encargado (Stripe) y la transferencia al extranjero?
3. ¿Qué texto debe llevar la casilla y el aviso antes de cobrar? Propuesta: «Guardar esta tarjeta para pagar mis próximas reservas. Te avisaremos el monto antes de cada cobro y puedes quitarla cuando quieras.»
4. La retención (cargo pendiente) hasta que confirma el proveedor: ¿cuánto tiempo máximo y qué debe decir el aviso? Stripe la permite hasta 7 días.
5. ¿Hace falta mencionarlo en los Términos y Condiciones o en el contrato de adhesión con PROFECO?

## Qué no cambia
- FREETOUR y los afiliados siguen con sus propias ligas; no pasan por este cobro.
- No guardamos números de tarjeta ni CVV (los tiene Stripe, PCI DSS).
