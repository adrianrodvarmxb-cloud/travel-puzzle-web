# Momentos y canales de cada complemento (19-12-2026)

Pedido de Adri (19-12-2026):
- «haz un mejora analisis de los momentos en los que se ofrece cada servicio y el canal considera que existe MIla API Whtsaap. Mail compañamiento,journey dentro de pagina,y revisa cuales mas»
- «de cada compkeneto por ejemplo tiqets cuando y demas»
- «y como 3e intregra MIlka con laproimesa que pusimos en la pogina de que ella conecta las ciudades y y te de oplan por dia y te acompaña cada dia»
- Para la auditoría UX/UI (frente 16): «enfasis en la forma en laque sepagan cda complmento para que sea ligera y familiar» y «revisa como se ofrecen tikets, getyourguide […] tomando de punto de partida como lo hacen refrentes […] metiendo todos nuestros recurso de IA y plugins para qe ea una eperiencia que se sienta intrgral 360 y muy simple de usar».

**Base:** `origin/main` acbe6dac y las banderas de producción (`wrangler.jsonc`, `FLAGS`). Es un análisis, no código. Cada cambio propuesto pasa por una tarjeta a Adri, una por una, y por su PR con humo y su OK visual.

**Lo que no se revisó:**
- El repositorio de Mila (zoefel-mila): su interruptor de avisos, las plantillas de Meta y si Mila ofrece complementos en el chat.
- Las prácticas de los referentes: lo que se dice de ellos sale de lo que ya se conoce de esos sitios y **no se verificó hoy**. Hay que revisarlo en la auditoría UX/UI antes de decidir.

## 1. Canales que existen hoy

| Canal | Qué es | Estado |
|---|---|---|
| Página (journey) | Inicio, /tours, /destinos, ficha, /traslados, Arma tu viaje («Tu viaje por día»), pago, /viajes/gracias, Mi reserva | En producción |
| Correo | Confirmaciones, pago, recordatorios, reseña, alternativas y venta cruzada (solo FREETOUR) | En producción |
| Acompañamiento | Tarea programada cada 5 min: recordatorio 48 h, mañana del tour, reseña, vigilancia de Tangol, «Agregar a mi calendario» (`src/acompanamiento/`) | En producción, por correo |
| Mila por WhatsApp (botón) | Ficha (bloque 17), «Pedir a Mila» en adicionales, botón en los correos | En producción |
| Mila por WhatsApp (avisos con plantilla de Meta) | Confirmada, recordatorio, mañana del tour y reseña, con foto y botón (`src/acompanamiento/aviso-mila.ts`) | **Solo a números de Adri** (Mila en modo «prueba») |
| Mila por API (`/api/agente/*`) | Catálogo, precios con adicionales, reservas del cliente, cobro y liberación de la retención; lectura del carrito | En producción; **el carrito solo en preview**. No ve los complementos del registro (Kiwitaxi, Airalo, Tiqets…) |
| Script de afiliados (Travelpayouts Drive) | Ligas y widgets automáticos en /traslados | En producción |
| Push / PWA | — | No existe (frente 15) |

## 2. Por complemento: cuándo, por dónde y cómo se paga hoy

Pago «en el proveedor» = liga de afiliado de Travelpayouts. El cliente paga en el sitio del proveedor y nosotros no cobramos nada.

| Complemento | Dónde sale hoy | Dónde NO sale | Condición | Cómo se paga |
|---|---|---|---|---|
| **Tiqets** (entradas) | Solo en el carrusel de Arma tu viaje | Ficha, /traslados, correos, Mila, acompañamiento | 146 ciudades; si la ciudad tiene Go City, gana Go City | En Tiqets |
| **Go City** (pase) | Solo en el carrusel | Ficha, /traslados, correos, Mila | 24 ciudades | En Go City |
| **Klook** | En ningún lado (solo la constante del programa) | — | Pendiente (REQ-11551) | En Klook |
| **Kiwitaxi** (traslado) | /traslados (widget), ciudad (tarjeta), ficha bloque 19 (nunca FREETOUR), carrusel, correos de FREETOUR (liga a /traslados) | Correos de Tangol y viajes, avisos de Mila, pago, gracias | Toda ciudad | En Kiwitaxi (USD) |
| **GetTransfer, Welcome Pickups** | Solo /traslados | Ciudad, carrusel, ficha, correos, Mila | Liga fija, sin lista de ciudades | En el proveedor |
| **Big Bus** | /traslados, ciudad (en sus ciudades), ficha bloque 19 | Carrusel donde ya sale en la tarjeta | Compra directa apagada (`BIGBUS_OCTO_ENABLED=false`) | En nuestro sitio, por solicitud |
| **Airalo** (eSIM) | Solo el carrusel | /traslados, ficha, correos, Mila | Todo país menos Cuba; sube en China; se oculta a mexicanos en México | En Airalo |
| **Yesim** (eSIM) | Solo el carrusel, solo Cuba | Todo lo demás | Cuba | En Yesim |
| **Radical Storage** (maletas) | /traslados al fusionar #1549 (OK de Adri 19-12) | Carrusel (no cabe con el tope firmado REQ-108/184), ficha, correos, Mila | Liga fija | En Radical Storage |
| **AirHelp** (vuelo retrasado) | Correos «retenida» y «pago recibido» de viajes con vuelo interno, al fusionar su rama (OK de Adri 19-12) | Ficha (decisión de Adri), Mila, acompañamiento | Adicional `internal-flight` | En AirHelp |
| **Compensair** | En ningún lado | — | Sin uso | — |
| **Seguro** | En ningún lado; en el carrusel cae en «Te lo cotiza tu asesor» | Todo | Sin proveedor (REQ-326) | — |
| **Alojamiento, renta de autos, transporte** | Tarjeta del asesor por WhatsApp en el carrusel (casi nunca entra en las 3-4 visibles) | Todo lo demás | Sin adaptador; autos fuera de alcance | Por Mila |
| **Visa / ETIAS** | Solo información en «Antes de ir» de la ficha | Carrusel (banderas apagadas) | — | No se vende |
| **Otros tours** (venta cruzada) | Ficha bloque 20, inicio, carrusel, correos de FREETOUR, alternativas cuando no hay lugar | Recordatorios y reseña de Tangol y viajes; avisos de Mila | Nunca FREETOUR por correo sin permiso | En nuestro sitio |
| **Adicionales del viaje** | Ficha «Opciones» (con precio), casilla del formulario, correo de solicitud, «Adicionales» en Arma tu viaje («Pedir a Mila»), API de Mila | Acompañamiento | Por viaje | En nuestro sitio (Stripe, dentro del total) |

## 3. Por momento del viaje del cliente

| Momento | Página | Correo | Mila (WhatsApp / API) | Acompañamiento |
|---|---|---|---|---|
| Descubrir (inicio, /tours, destinos) | Tours; transporte en la ciudad | — | Botón | — |
| Ficha | Traslado (Kiwitaxi), otros tours, adicionales | — | Bloque 17 | — |
| Arma tu viaje / «Tu viaje por día» | Carrusel: tour, traslado, eSIM, entradas | — | «Revisar mi viaje con Mila» **solo preview** | — |
| Pago | Nada | — | — | — |
| Gracias | Botón a Arma tu viaje y WhatsApp | Retenida / pago recibido (+AirHelp al fusionar) | — | — |
| Antes del viaje (48 h, mañana del tour) | — | FREETOUR: con venta cruzada; Tangol y viajes: **nada** | Avisos sin complementos y solo en prueba | Recordatorios por tour, sin complementos |
| Durante el viaje | — | Solo avisos de cambios de Tangol | — | Vigilancia de Tangol |
| Después | — | Reseña (sin ofertas, por regla) | Aviso de reseña (prueba) | Reseña |

## 4. Lo que encontré

**Huecos**
1. **eSIM y entradas solo llegan por Arma tu viaje.** No salen en la ficha, en /traslados, en ningún correo ni con Mila. Quien no entra al carrusel nunca los ve.
2. **El acompañamiento va por tour, no por día del viaje.** La página promete «Recibe tu plan día a día» y «Revísalo con Mila», pero nadie entrega ese plan: no hay un mensaje por día que una las ciudades.
3. **Los correos y avisos de Tangol, Big Bus y viajes no ofrecen nada**, mientras los de FREETOUR sí.
4. **La API de Mila no ve los complementos del registro.** Mila no puede ofrecer la eSIM, el traslado ni las entradas del día.
5. **Mila por WhatsApp a clientes sigue en prueba.** El paso 4 de «Te armamos tu viaje» está oculto por eso (`PASO_CONFIRMA_ON = false`).

**Cosas que chocan o se repiten**
6. Tres traslados compiten en /traslados (Kiwitaxi, GetTransfer, Welcome Pickups) sin una regla de cuál va primero.
7. Kiwitaxi está vetado en la ficha de FREETOUR, pero sale en los correos de FREETOUR y en Arma tu viaje armado desde una reserva FREETOUR. **Hay que revisarlo con la skill de cumplimiento FREETOUR.**
8. Los adicionales del viaje se ofrecen dos veces: con precio en la ficha y otra vez como «Pedir a Mila».
9. Seguro, alojamiento y autos llevan a la misma tarjeta del asesor, sin producto detrás.
10. El texto de /traslados dice que los complementos «también aparecen en Arma tu viaje», pero GetTransfer y Welcome Pickups no aparecen ahí.

**Cómo se paga (para la auditoría UX/UI)**
- Hoy cada complemento de afiliado se paga en un sitio distinto (Tiqets, Airalo, Kiwitaxi, etc.). En un viaje de varias ciudades el cliente sale a 3 o 4 sitios y paga 3 o 4 veces.
- `CART_PAYMENTS_ENABLED=true`, pero ningún adaptador cobra en nuestro sitio.
- Lo ligero y familiar sería un solo lugar que reúna todo, aunque cada proveedor cobre por su lado.

## 5. Propuesta: «Tu viaje por día» como eje y Mila como quien lo entrega

**Qué hacen los referentes (sin verificar hoy)**
- GetYourGuide y Viator mandan antes del viaje correos y avisos de la app con «cosas que hacer» en la ciudad y fecha de la reserva.
- Tiqets ofrece la entrada en la ficha del lugar y en la confirmación.
- Ninguno ofrece compensación de vuelos en la ficha. Eso ya lo decidió Adri: AirHelp va después de comprar.

**Propuesta por momento.** Cada punto sería una tarjeta aparte.

| # | Momento | Canal | Qué se ofrece | Por qué |
|---|---|---|---|---|
| P1 | Ficha | Página (bloque 19 «Completa tu viaje») | Además del traslado: la entrada (Tiqets/Go City) y la eSIM del país | Hoy solo se ven en el carrusel (hueco 1) |
| P2 | Gracias y correo de confirmación | Página y correo | «Tu viaje por día» con los complementos de cada ciudad y un botón a Arma tu viaje | Es el momento en que el cliente piensa en el resto del viaje |
| P3 | 7 a 3 días antes de cada ciudad | Correo y Mila (WhatsApp) | eSIM antes de volar; traslado de llegada; entradas del día libre | Cerca del uso, como los referentes |
| P4 | Día de llegada y de salida | Mila (WhatsApp) | Traslado y guarda equipaje (Radical Storage) | Lo que se necesita ese día |
| P5 | Cada mañana del viaje | Mila (WhatsApp), respaldo por correo | El plan del día: tour, punto de encuentro, qué llevar y un complemento si aplica | Cumple «te acompaña cada día» |
| P6 | Después del vuelo | Correo | AirHelp (ya aprobado) | Ya decidido |
| P7 | API de Mila | API | Exponer los complementos del registro por ciudad y fecha | Sin esto Mila no puede hacer P3-P5 |
| P8 | Pago de complementos | Página | Una sola lista «Tus complementos» con el estado de cada uno (pendiente/comprado) y un botón por proveedor; a futuro cobrar en un solo pago donde el proveedor tenga API | Lo ligero y familiar que pidió Adri |

**Orden de dependencias**
1. P7 (API de Mila) va antes de P3, P4 y P5.
2. P3 a P5 necesitan que Mila salga de prueba, y eso lo decide Adri.
3. P1, P2 y P6 no dependen de nada.
4. P8 entra en la auditoría UX/UI (frente 16).

**Candados**
- Todo correo o WhatsApp con oferta necesita el consentimiento de marketing (`MARKETING_CONSENT_ENABLED`).
- Nada de FREETOUR por correo sin su autorización.
- El copy solo promete lo que ya está en producción.
