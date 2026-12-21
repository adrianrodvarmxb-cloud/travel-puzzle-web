# Consulta Legal: usar la tarjeta en todas las piezas del mismo viaje sin casilla (REQ-11701)

Fecha: 21-12-2026. Pide: Adri (PO), 21-12-2026: «SI MANDA CONSULTYA Y EN CUANTO APRUEBA HAZL EL CAMBIO». Estado: **respondida por Consulta Legal el 21-12-2026: SÍ, con 7 condiciones** (ver `dictamen-tarjeta-mismo-viaje-2026-12-21.md`). Antecedente: `docs/legal/consulta-guardar-tarjetas-2026-12-20.md` y su dictamen `legal/consulta-legal/dictamenes/2026-12-20-guardar-tarjetas.md` (Proyecto). No se programa nada hasta la respuesta.

## Qué se propone
1. En «Arma tu viaje» el cliente paga **una vez**. Sin casilla, la tarjeta queda en Stripe **solo para las piezas de ese mismo viaje** (mismo pedido).
2. Cada pieza se cobra cuando su proveedor la confirma, con aviso previo por correo (monto, quién opera, política de cancelación), **sin que el cliente haga clic en cada pieza**.
3. Al terminar el viaje, la tarjeta ya no se usa para nada más. Para compras futuras sigue la casilla sin marcar del dictamen del 20-12.
4. Texto antes de pagar (propuesta): «Usaremos esta tarjeta para cobrar cada pieza de este viaje cuando su proveedor la confirme. Antes de cada cobro te avisamos el monto. No la usaremos para nada más.»
5. Referentes: hoteles y Viator cobran pagos posteriores de la misma reserva con la tarjeta dada al reservar.

## Preguntas para Legal
1. El dictamen del 20-12 pidió «nunca se cobra sin el clic del cliente en esa pieza» y dijo que la reforma de cobros automáticos (LFPC 76 Bis fr. VIII, DOF 12-12-2025) no aplicaba **porque cada cobro lo confirmaba el cliente**. Con cobros iniciados por nosotros (sin clic), ¿aplica esa reforma y qué exige?
2. ¿Basta el aviso antes de pagar como consentimiento para cobros posteriores del mismo pedido, o hace falta una casilla o aceptación aparte?
3. Retención: con cobro iniciado por el comercio, Visa baja a 4 días y 18 h. ¿Retenemos al pagar o cobramos cada pieza hasta que confirma el proveedor (cargo nuevo)? ¿Qué debe decir el aviso?
4. Aviso de privacidad y Términos: ¿qué cambia frente al texto aprobado el 20-12?
5. ¿El contrato PROFECO 6635-2023 (cl. TERCERA, «cada cobro lo autoriza el cliente») sigue sin cambio?

## Qué no cambia
- No guardamos números de tarjeta ni CVV (Stripe, PCI DSS). FREETOUR y afiliados siguen con sus ligas.
- Se puede quitar la tarjeta en Mi cuenta. Encender el cobro sigue pidiendo el sí de Adri en el momento.
