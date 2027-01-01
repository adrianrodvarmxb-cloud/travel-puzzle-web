# Dictamen Consulta Legal: cobrar las piezas del mismo viaje con la misma tarjeta, sin casilla (REQ-11701)

21 dic 2026. Responde las 5 preguntas de `docs/legal/consulta-tarjeta-mismo-viaje-2026-12-21.md` (PR #1615 de travel-puzzle-web). **Puntos abiertos sin propuesta: 0.**

**Conclusión: SÍ se puede, sin casilla y sin clic en cada pieza, si se cumplen las 7 condiciones de abajo.** El cambio principal sobre la propuesta: el aviso no basta como texto suelto. El botón con el que el cliente paga tiene que ser la autorización, con la lista de piezas y montos a la vista.

API: no aplica (no es acuerdo con proveedor; Stripe ya está integrado).

## Revisado antes de dictaminar
- **Firmado:** contrato PROFECO 6635-2023, cls. TERCERA, CUARTA b), NOVENA, DÉCIMA SEGUNDA y DÉCIMA CUARTA, y su nota final.
- **Sitio y código:** `terminos.ts`, `privacidad.ts`, `src/legal/lib/aceptacion.ts` (REQ-11363: hoy se aceptan los Términos sin casilla, con una línea antes de pagar), `src/payments/lib/checkout.ts`, `src/cart/lib/cobro.ts`.
- **Decidido:** dictámenes del 18-12 (venta fuera de México) y del 20-12 (guardar tarjetas); Adri, 16-12: nunca se cobra antes de que confirme el proveedor.
- **Referentes:** Viator guarda la tarjeta al reservar y la cobra sola 2 días antes («will automatically charge the card on file 2 days before the start of the experience»). En sus productos de confirmación manual cobra solo cuando el proveedor confirma.
- Correos con proveedores: no aplica. Nada sale a terceros.

## Dos correcciones
1. **Al dictamen del 20-12, punto 1.** Decía que, si algún día se cobraba sin clic, la reforma aplicaba «completa». Es demasiado amplio: con el decreto y el dictamen del Senado leídos hoy, la reforma se dirige a suscripciones y membresías (punto 1). Su condición 1 («nunca se cobra sin el clic del cliente en esa pieza») queda **sustituida solo para las piezas del mismo pedido**. Para compras futuras sigue igual.
2. **A la consulta, pregunta 5.** La cl. TERCERA no dice «cada cobro lo autoriza el cliente». Dice que no se puede cobrar otra cantidad que la del Anexo, «salvo que El cliente autorice de manera escrita algún otro cobro no estipulado».

## 1. ¿Aplica la reforma de cobros automáticos? Por su letra y su fin, no. Aun así cumplimos lo que pide.
- **Qué regula.** LFPC art. 76 Bis fr. VIII: informar si el servicio «implica cobros automáticos **recurrentes**, su periodicidad, monto y fecha de cobro», con consentimiento expreso e informado. El decreto (DOF 12-12-2025) se titula «en materia de cancelación de **suscripciones y membresías** con cobro recurrente», y el dictamen del Senado habla de suscripciones, membresías y renovaciones.
- **Lo nuestro es distinto.** Cada pieza se cobra una sola vez, por un servicio que el cliente eligió, a un monto conocido. No hay periodicidad ni renovación.
- **Límite de esta lectura.** La ley no define «recurrentes» y no encontré criterio de PROFECO sobre cobros únicos diferidos. Como varios cargos automáticos en una tarjeta podrían leerse de otra forma, se cumple de todos modos: información destacada, monto, momento del cobro, consentimiento expreso y forma de detenerlo. Con eso el resultado es válido en las dos lecturas.
- **El aviso de 5 días naturales no aplica:** es solo para la «renovación automática del servicio».
- **Lo que sí aplica siempre:** art. 10, segundo párrafo (prohibido «aplicar cargos sin previo consentimiento del consumidor o que no se deriven del contrato»), art. 7 Bis (monto total notorio) y art. 76 Bis fr. V.

## 2. ¿Basta el aviso antes de pagar? No como texto suelto. Sí cuando el botón es la autorización. No hace falta casilla.
- **Cobro.** Ninguna de estas normas exige una casilla: piden que el consentimiento sea previo, expreso e informado, y nosotros tenemos que probarlo. Un botón que dice lo que autoriza, junto a la lista de piezas y montos, es una aceptación expresa por medio electrónico (CCom arts. 80 y 89 y ss.; contrato, cl. DÉCIMA CUARTA).
- **Datos personales.** Los datos financieros piden consentimiento expreso, salvo las excepciones del art. 9 (LFPDPPP art. 7). El art. 9 fr. IV exceptúa lo que se requiere para «cumplir obligaciones derivadas de una relación jurídica» con el titular. Usar la tarjeta para pagar **este** pedido entra ahí. Guardarla para compras futuras no: por eso esa casilla sigue.
- **Visa** distingue igual: una tarjeta que se conserva para completar «a single purchase (including multiple authorizations related to the particular transaction)» no se considera credencial almacenada. Su guía pública es de 2017, así que se informa al cliente todo lo que Visa pide para las credenciales almacenadas: últimos 4 dígitos, uso, monto, evento que dispara el cobro, cancelación y vigencia.
- **Stripe** pide consentimiento explícito para cobrar sin el cliente presente. La casilla es el ejemplo que da, no el único medio. Los términos deben decir qué cobros se inician, cuándo, cómo se calcula el monto y la política de cancelación, y hay que guardar el registro.

**Texto en nuestra página, antes de ir a Stripe** (sustituye al propuesto; mismo tamaño de letra que el resto, sin esconderlo tras un enlace):

> **Pagas una vez y cobramos cada servicio cuando se confirma**
> [Servicio] · opera [prestador] · $X MXN · [política de cancelación]
> [… una línea por pieza …]
> Total máximo: $T MXN
>
> Al pulsar el botón autorizas a Travel Puzzle a cobrar en tu tarjeta cada servicio de esta lista, por el monto que ves, una sola vez y solo cuando su prestador lo confirme. Te escribimos antes de cada cobro. Si un prestador no confirma, ese servicio no se cobra. Puedes quitar un servicio sin confirmar, o tu tarjeta, cuando quieras desde el enlace de tu reserva o en Mi cuenta. No usaremos tu tarjeta para nada más: la borramos cuando se resuelva el último servicio.
>
> **[Autorizar y pagar mi viaje]**

**Texto en la página de Stripe** (`custom_text.submit`):
> «Autorizas a Travel Puzzle a cobrar cada servicio de tu viaje [folio], hasta $T MXN en total, cuando su prestador lo confirme. No la usaremos para nada más.»

Stripe muestra por su cuenta un aviso genérico de «pagos futuros», más amplio que lo que pedimos. Se oculta con `consent_collection.payment_method_reuse_agreement.position=hidden`, porque el nuestro lo sustituye.

## 3. ¿Retener al pagar o cobrar al confirmar? Cobrar cada pieza cuando su proveedor confirma, como cargo nuevo y sin retención larga.
- **Por qué no retener todo al pagar.** Un pago de Stripe hace una sola retención. Cobrarla por partes (*multicapture*) exige el plan IC+ y, además, vence a los 7 días. Una retención iniciada por nosotros dura en Visa 4 días y 18 horas, menos que el corte actual de 6 días.
- **Cómo queda.**
  - Al autorizar, Stripe solo verifica la tarjeta (`mode=setup`). No se cobra ni se retiene nada.
  - Al confirmar el proveedor, sale el correo y se hace el cargo por el monto exacto.
  - En las piezas de confirmación inmediata (Tangol) pasa al momento, con la retención de segundos que ya existe.
  - Una sola pieza fuera de este flujo sigue con la retención de hoy, hasta 6 días.
- **Si el banco rechaza o pide verificar.** Un solo intento; no se reintenta solo (Visa: no completar la transacción tras un rechazo). El cliente recibe un enlace para pagar esa pieza con su clic, con 24 horas o hasta el corte del proveedor, lo que venza antes. Sin pago, la pieza se cancela sin cargo y las demás siguen.
- **Protección de Travel Puzzle.** Sin retención no hay fondos asegurados. Por eso el lugar se le confirma al cliente **solo cuando el cargo pasó**, y a un proveedor que penaliza desde la confirmación se le pide confirmar «sujeto a pago». Si no lo acepta, esa pieza se paga con el flujo actual de retención.

**Correo antes de cada cobro:**
> Asunto: «[Prestador] confirmó [servicio]: vamos a cobrar $X MXN»
> «[Prestador] confirmó tu lugar en [servicio], [fecha]. Haremos el cargo de $X MXN a tu tarjeta •••• 1234, como lo autorizaste el [fecha] en tu viaje [folio]. Tu lugar queda firme cuando pase el cargo; te enviaremos el comprobante. Cancelación: [política]. ¿Algo no está bien? [Ver mi reserva]»

**Correo si no pasa el cargo:**
> «Tu banco no autorizó el cargo de $X MXN por [servicio]. No se cobró nada. Para conservar tu lugar, paga aquí antes del [fecha y hora]: [enlace]. Los demás servicios de tu viaje siguen igual.»

## 4. Aviso de privacidad y Términos: se suma lo del mismo viaje; lo aprobado el 20-12 para compras futuras se queda.
**Aviso integral**, en las finalidades necesarias:
> «Si paga varios servicios de un mismo viaje, conservar una referencia de su tarjeta para cobrar cada servicio que usted autorizó cuando su prestador lo confirme. La tarjeta la guarda Stripe y se elimina cuando se resuelve el último servicio de ese viaje.»

**En «¿Qué datos…?»**, el texto del 20-12 cambia su inicio «Si guarda una tarjeta:» por:
> «Si paga un viaje con varios servicios o guarda una tarjeta: marca, últimos cuatro dígitos y vencimiento. Nunca recibimos el número completo ni el código de seguridad.»

**Línea de Stripe** (sustituye a la del 20-12):
> «Stripe: procesa los pagos con tarjeta y guarda su tarjeta para cobrar los servicios del viaje que usted autorizó o, si usted lo elige, para pagos futuros; trata los datos en Estados Unidos y otros países conforme a nuestras instrucciones. Nunca guardamos el número completo de su tarjeta.»

**Aviso simplificado**, una frase más:
> «Si paga varios servicios de un mismo viaje, Stripe conserva su tarjeta solo para cobrarlos cuando se confirmen y después se elimina.»

**Términos, «Política de pago».** El párrafo del 20-12 decía «TRAVEL PUZZLE nunca hace cargos automáticos con ella», que ya no sería cierto. Se sustituye por estos dos:
> «Pago de un viaje con varios servicios. Al pulsar “Autorizar y pagar mi viaje”, EL CLIENTE autoriza a TRAVEL PUZZLE a cobrar en su tarjeta cada servicio de la lista que se le muestra, por el monto en pesos ahí indicado, una sola vez y únicamente cuando el prestador lo confirme. TRAVEL PUZZLE avisa por correo antes de cada cobro. Si el monto, la fecha o el prestador cambian, se requiere una nueva autorización de EL CLIENTE. El servicio que el prestador no confirme no se cobra. Si el banco no autoriza un cargo, EL CLIENTE recibe un enlace para pagarlo; si no lo paga en el plazo indicado, ese servicio se cancela sin cargo. EL CLIENTE puede retirar un servicio aún no confirmado, o su tarjeta, en cualquier momento; los servicios sin confirmar quedan entonces sin cobro. A los ya confirmados se les aplica su política de cancelación, sin perjuicio del derecho de cancelar dentro de los cinco días hábiles previsto en el contrato. La tarjeta se elimina cuando se resuelve el último servicio y, a más tardar, el día en que inicia.»

> «Tarjeta guardada para compras futuras. Si EL CLIENTE elige guardar su tarjeta, la conserva el procesador de pagos (Stripe) y TRAVEL PUZZLE solo conoce su marca, últimos cuatro dígitos y vencimiento. Para compras distintas del viaje autorizado, solo se usa cuando EL CLIENTE confirma cada pago, después de ver el monto, el prestador y la política de cancelación. Cuando ese pago se retiene en espera del prestador, la retención dura hasta 6 días y se libera sin cargo si no confirma. EL CLIENTE puede quitar su tarjeta en cualquier momento desde Mi cuenta.»

Van en los 6 idiomas. El español es el texto que rige (LFPC art. 85).

## 5. ¿Cambia el contrato PROFECO 6635-2023? No.
- La **cl. TERCERA** se cumple: los montos autorizados son los del pedido, que hace las veces del Anexo, y nunca se cobra más.
- La **cl. CUARTA b)** ya permite pagar en parcialidades si se entregan por escrito las fechas y los montos parciales. Lo cubre el **comprobante de autorización** por correo, con piezas, montos y momento de cobro («al confirmar el prestador, a más tardar el [fecha de corte]»).
- La **cl. DÉCIMA SEGUNDA** ya prevé el pago final una vez confirmados los servicios. La **NOVENA** (cancelar en 5 días hábiles) no se toca.
- Un análisis de Greenberg Traurig (19-12-2025) dice que deben reinscribirse los contratos «que incluyan esquemas de suscripción». El nuestro no los tiene. Solo habría que pedir la modificación (LFPC art. 87) si cambiaran sus obligaciones, y no cambian.

## Condiciones (van al código como pruebas REQ-11701)
1. Botón propio con la lista de piezas, montos en MXN y total máximo a la vista, antes de Stripe.
2. Solo se cobran las piezas de esa lista, **una vez cada una**, por ese monto o menos. Una pieza nueva, un aumento o un cambio de fecha o prestador piden otra autorización.
3. Se cobra solo tras la confirmación del proveedor y con el correo ya enviado. Si el correo falla, no se cobra.
4. Un solo intento. Si se rechaza, enlace al cliente.
5. Evidencia: fecha y hora, folio, versión e idioma del texto, piezas, montos, últimos 4 dígitos. Se envía copia al cliente.
6. La tarjeta de este flujo no aparece en compras futuras (Stripe la marca `allow_redisplay=limited`) y se desvincula al resolverse la última pieza, a más tardar el día en que inicia. Si el cliente marcó la casilla de compras futuras, se conserva solo para eso.
7. «Quitar servicio» y «Quitar tarjeta» deben funcionar en producción **antes** de publicar los textos, también para quien compró sin cuenta (enlace de Mi reserva).

**Residentes de la UE:** sigue el dictamen del 18-12, punto 2.5. No se combina hotel ni traslado con tours, y un solo pago lo haría más claramente un paquete. Varios tours de un día sí. Extime sigue en máximo 1 por carrito (Adri, 18-12).

## Riesgos
| Nivel | Riesgo | Cómo queda cubierto |
|---|---|---|
| Medio | El proveedor confirma y el cargo no pasa | Lugar firme solo con cargo; «sujeto a pago»; enlace de 24 h |
| Medio | El cliente desconoce un cargo ante su banco | Autorización con montos, correo previo y evidencia |
| Bajo | PROFECO lee los cobros como «recurrentes» | Ya se cumple lo que pide la fr. VIII |

## Lista de control
| # | Pregunta | Estado |
|---|---|---|
| 1 | Reforma de cobros automáticos | Resuelto: no aplica por su letra; se cumple igual |
| 2 | Consentimiento | Resuelto: botón que autoriza, sin casilla |
| 3 | Retención o cargo | Resuelto: cargo al confirmar, sin retención larga |
| 4 | Aviso y Términos | Resuelto: textos redactados |
| 5 | Contrato PROFECO | Resuelto: sin cambio |

**Puntos abiertos sin propuesta: 0.**

## Para quien lo construya
- La orden de Adri (21-12: «en cuanto aprueba hazl el cambio») cubre construirlo con `CART_CHECKOUT_ON` apagada. Los textos legales se ven al publicarse: van en su propio PR, con su OK visual y cuando la condición 7 esté en producción. Encender el cobro pide su sí en el momento.
- Actualizar REQ-11701 (hoy dice «sin la casilla no se guarda nada») y el punto 1 de R3-3 en STATUS.md («sin `off_session`»).
- Lección para `travel-puzzle-privado/docs/lecciones.md` (folio al apartarla): *el dictamen del 20-12 afirmó que la fr. VIII aplicaría «completa» a cualquier cobro sin clic, sin leer el título del decreto ni el dictamen del Senado. Regla: antes de decir que una reforma aplica o no, se leen el decreto completo y su dictamen legislativo.*
- `/goal` interactivo: «Implementa REQ-11701 mismo viaje tras `CART_CHECKOUT_ON`. Meta: 7 de 7 condiciones con test `REQ-11701` en verde. Evidencia: salida de `npx vitest run src/cart src/payments` y `npx tsc --noEmit`. Tope: 25 turnos.»
- `/goal` sin supervisión: la misma meta y evidencia, tope 40 turnos, sin encender banderas ni publicar textos; si algo falla 3 veces, detente y reporta NO CUMPLIDO.

## Nota 1-1-2027 (REQ-12537)
El punto 3 (no retener) queda sin efecto: desde REQ-12398 cada autorización es de una sola pieza, que es el caso que este mismo dictamen resuelve con «la retención de hoy, hasta 6 días». El PO pidió que retenga al momento. Los textos suman una frase sobre la retención (versión `2027-01-01`).
