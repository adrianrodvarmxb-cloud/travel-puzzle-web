# Consulta Legal: guardar la tarjeta del cliente para pagar después en un toque (D15)

Folio: REQ-11701 (R3-3). Fecha: 20-12-2026. Pide: Adri (PO). Estado: **respondida por Consulta Legal el 20-12-2026** (dictamen en el Proyecto: `legal/consulta-legal/dictamenes/2026-12-20-guardar-tarjetas.md`); textos **aprobados por Adri** en tarjeta el 20-12-2026 17:20 UTC («Sí, aplícalos»); se aplican en R3-3 de STATUS.md. No se enciende `CART_CHECKOUT_ON` sin la respuesta.

## Qué vamos a hacer
1. En el primer pago del carrito, la página de Stripe le muestra al cliente una casilla «guardar tarjeta para próximas compras», **sin marcar**. La tarjeta se guarda en Stripe, no en Travel Puzzle; nosotros solo vemos la marca y los últimos 4 dígitos.
2. Después, cada pieza del carrito (tour, traslado, actividad) se paga con un botón «Pagar con tu tarjeta •••• 1234». Antes de cobrar se le muestra al cliente el monto, quién opera el servicio y la política de cancelación, y él confirma en la página de Stripe.
3. Cada pieza se **retiene** (no se cobra) hasta que su proveedor confirma; si el proveedor la rechaza, se libera sin cargo.
4. El cliente puede quitar su tarjeta guardada cuando quiera.
5. Referentes: Viator, GetYourGuide y Klook guardan la tarjeta con permiso explícito y cobran con aviso previo.

## Preguntas para Legal
1. ¿La casilla sin marcar de Stripe y el aviso antes de cada cobro bastan como consentimiento expreso (LFPC art. 76 Bis; la NOM-247-SE-2021 citada al inicio es de inmuebles y no aplica, ver L-126)?
2. ¿Qué hay que agregar al **Aviso de privacidad** (LFPDPPP 2025): finalidad «guardar el medio de pago para compras futuras», el encargado (Stripe) y la transferencia al extranjero?
3. ¿Qué texto debe llevar la casilla y el aviso antes de cobrar? Propuesta: «Guardar esta tarjeta para pagar mis próximas reservas. Te avisaremos el monto antes de cada cobro y puedes quitarla cuando quieras.»
4. La retención (cargo pendiente) hasta que confirma el proveedor: ¿cuánto tiempo máximo y qué debe decir el aviso? Stripe la permite hasta 7 días.
5. ¿Hace falta mencionarlo en los Términos y Condiciones o en el contrato de adhesión con PROFECO?

## Qué no cambia
- FREETOUR y los afiliados siguen con sus propias ligas; no pasan por este cobro.
- No guardamos números de tarjeta ni CVV (los tiene Stripe, PCI DSS).

## Respuesta de Consulta Legal (20-12-2026, 0 puntos abiertos)
1. **Consentimiento: sí basta**, con tres condiciones que se prueban en el PR que enciende el cobro: nunca se cobra sin el clic del cliente en esa pieza (sin cobros en segundo plano), la casilla sale sin marcar y se guarda la evidencia (fecha, folio y versión del texto). LFPDPPP art. 7: los datos financieros piden consentimiento expreso, y marcar una casilla lo es. La reforma de cobros automáticos (LFPC 76 Bis fr. VIII, DOF 12-12-2025) no aplica mientras cada cobro lo confirme el cliente.
2. **Aviso de privacidad:** finalidad nueva «guardar la tarjeta», marcada como no necesaria y con consentimiento (art. 15 fr. III), con forma de quitarla (Mi cuenta o correo «Quitar tarjeta»). Stripe es **persona encargada**, no transferencia (art. 2 fr. XX), así que no pide cláusula de aceptación; solo se precisa su línea y que trata datos en EE. UU.
3. **Texto de la casilla:** «Si marcas "guardar tarjeta", la usaremos solo cuando tú lo pidas para pagar tus próximas reservas. Antes de cada pago verás el monto y lo confirmarás. Puedes quitarla cuando quieras en Mi cuenta.» La etiqueta de la casilla de Stripe Checkout no se cambia; nuestro texto va arriba del botón (`custom_text.submit`).
4. **Retención: hasta 6 días**, como hoy (7 días − 24 h). Con cobro iniciado por el cliente, Visa, Mastercard, Amex y Discover dan 7 días; si lo iniciara el comercio, Visa baja a 4 días y 18 h.
5. **Contrato PROFECO 6635-2023: sin cambio** (cl. CUARTA a ya admite tarjeta; cada cobro lo autoriza el cliente, cl. TERCERA). **Términos: un párrafo** «Tarjeta guardada» en «Política de pago», en los 6 idiomas.

Textos completos y fuentes en el dictamen. Antes de publicar el aviso debe existir «Quitar tarjeta» en Mi cuenta.
