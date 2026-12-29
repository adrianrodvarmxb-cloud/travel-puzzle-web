# Guía de UX y UI: qué dicen los referentes y cómo se aplica (REQ-11771)

Adri, 22-12-2026: «guías de Nielsen Norman, Apple, Google y Baymard, esto mételo en MD o donde se garantice que todas las decisiones que se puedan regir por esto se tomen automático, o las opciones que me presenten se basen desde aquí».

## Cómo se usa
1. Una duda de diseño se busca aquí. Si una regla la resuelve, se aplica sin preguntar y se avisa en una línea con su clave (por ejemplo, «UX-12, Baymard»).
2. Si la guía no la resuelve, se busca en la fuente original y se agrega la regla aquí con su enlace, en el mismo turno.
3. Solo si tampoco así se resuelve, se le pregunta a Adri. Las opciones salen de aquí, cada una con su fuente.
4. Orden cuando algo choca: ley y accesibilidad (WCAG) → decisión escrita de Adri → esta guía → lo que hagan Viator, GetYourGuide o Civitatis.
5. Antes de publicar cualquier cambio visible se vuelve a pasar por esta guía buscando mejoras, no solo incumplimientos. Lo que mejore se aplica y a Adri le llegan las capturas con cada cambio y su clave (Adri, 22-12-2026; REQ-11823).
6. Esto no sustituye el OK visual de Adri antes de publicar un cambio visible, ni sus candados.

Fuentes leídas en su página el 22-12-2026. Clave: NN = Nielsen Norman Group, HIG = Apple, M3 = Material 3 de Google, BAY = Baymard.

6. Antes de publicar cualquier cambio visible se pasa la pantalla por esta guía, se aplican las mejoras que salgan y se citan sus claves en la tarjeta del OK visual (REQ-11824; Adri, 22-12-2026).

## Botones
| Clave | Regla | Fuente |
|---|---|---|
| UX-01 | Zona de toque de 48 px en acciones principales y nunca menos de 44 px. Entre dos zonas, 8 px. | [HIG botones](https://developer.apple.com/design/human-interface-guidelines/buttons) (44 pt), [Material accesibilidad](https://m2.material.io/design/usability/accessibility.html) (48 dp y 8 dp) |
| UX-02 | Un solo botón relleno para la acción más importante de la pantalla (aquí, rojo de marca: REQ-11603). Lo demás va con contorno o como enlace. | [HIG botones](https://developer.apple.com/design/human-interface-guidelines/buttons), [M3 botones](https://m3.material.io/components/buttons/guidelines) |
| UX-03 | Entre varias opciones, la preferida se distingue por estilo, no por tamaño. | [HIG botones](https://developer.apple.com/design/human-interface-guidelines/buttons) |
| UX-04 | El texto dice qué pasa al tocar, en 1 a 3 palabras si se puede, en una línea y sin cortarse. Solo la primera letra en mayúscula. | [M3 botones](https://m3.material.io/components/buttons/guidelines) |
| UX-05 | Al tocar, el botón cambia de estado al momento. | [HIG botones](https://developer.apple.com/design/human-interface-guidelines/buttons) |

## Compra
| Clave | Regla | Fuente |
|---|---|---|
| UX-10 | La compra es lineal. La barra muestra todos los pasos reales, sin agrupar ni esconder, y los pasos hechos se pueden tocar para volver. | [BAY compra](https://baymard.com/blog/checkout-flow-ux-optimization) |
| UX-11 | El costo total se ve antes de elegir cómo pagar. En la revisión final no aparece ningún cargo nuevo. | [BAY compra](https://baymard.com/blog/checkout-flow-ux-optimization) |
| UX-12 | No se interrumpe la compra con ventanas que no pidió el viajero. | [NN ventanas](https://www.nngroup.com/articles/modal-nonmodal-dialog/) |
| UX-13 | Nada saca al viajero a otra pestaña o aplicación a media compra. La ayuda se abre en la misma página; si hay una salida, va en segundo lugar y con forma de volver. | [NN ventanas nuevas](https://www.nngroup.com/articles/new-browser-windows-and-tabs/) |
| UX-14 | La cuenta se ofrece al terminar, no durante el pago. | [BAY estado de la compra](https://baymard.com/blog/current-state-of-checkout-ux) |
| UX-15 | El botón de pago dice qué sigue (por ejemplo, «Continuar a Mercado Pago»). Nunca se manda a otra plataforma sin que el viajero la elija. | [BAY compra](https://baymard.com/blog/checkout-flow-ux-optimization) |
| UX-16 | Si el pago o el formulario falla, no se borra nada de lo escrito. | [BAY compra](https://baymard.com/blog/checkout-flow-ux-optimization), [NN formularios](https://www.nngroup.com/articles/web-form-design/) |
| UX-17 | Un paso terminado se resume a la vista, con opción de cambiarlo. | [BAY estado de la compra](https://baymard.com/blog/current-state-of-checkout-ux) |
| UX-18 | Las cantidades se cambian con botones − y +, no con una lista larga. | [BAY estado de la compra](https://baymard.com/blog/current-state-of-checkout-ux) |
| UX-19 | Al elegir personas, cada categoría dice su edad («Adultos, 18 a 50 años»), solo se ofrecen las categorías que pueden ir y se dice a quién no se admite. En la ficha, la edad es un dato propio con su etiqueta (REQ-11775). | [Viator, categorías de edad](https://partnerresources.viator.com/travel-commerce/merchant/agebands-pax-mix) («Adult (18-60)»; las combinaciones no válidas no se pueden elegir), [Civitatis](https://www.civitatis.com/es/el-calafate/senderismo-glaciar-perito-moreno/) (dato «Edad mínima») |

Excepción de Adri a la compra como invitado que recomienda Baymard: se compra con correo verificado (REQ-11075).

| UX-72 | Junto a cada precio se dice su unidad (por persona o por grupo) y a qué corresponde si es el más bajo; sin precio, qué sigue. Lectura de Adri (24-12-2026): «creo que no se entiende». | [BAY precio por unidad](https://baymard.com/blog/price-per-unit), UX-11 |

## Formularios
| Clave | Regla | Fuente |
|---|---|---|
| UX-20 | Se pide solo lo necesario. Con 10 a 15 campos a la vista la gente se intimida: se divide o se esconde lo poco común. | [BAY formularios](https://baymard.com/blog/form-design), [NN formularios](https://www.nngroup.com/articles/web-form-design/) |
| UX-21 | Una sola columna. | [BAY formularios](https://baymard.com/blog/form-design) |
| UX-22 | La etiqueta va arriba del campo y siempre visible. El texto gris de adentro no la sustituye. | [NN texto de ejemplo](https://www.nngroup.com/articles/form-design-placeholders/), [M3 campos](https://m3.material.io/components/text-fields/guidelines) |
| UX-23 | Se marcan los obligatorios y también los opcionales. | [BAY estado de la compra](https://baymard.com/blog/current-state-of-checkout-ux) |
| UX-24 | Junto al teléfono se explica para qué se usa. | [BAY estado de la compra](https://baymard.com/blog/current-state-of-checkout-ux) |
| UX-25 | El error sale al terminar el campo, no mientras se escribe, y se quita en cuanto se corrige. | [BAY validación](https://baymard.com/blog/inline-form-validation), [NN errores](https://www.nngroup.com/articles/errors-forms-design-guidelines/) |
| UX-26 | El error va junto a su campo, dice qué pasó y cómo se arregla, y no depende solo del color. Un resumen arriba puede acompañarlo, no sustituirlo. | [NN errores](https://www.nngroup.com/articles/errors-forms-design-guidelines/) |
| UX-27 | Con 2 o 3 opciones se muestran todas; no van en una lista desplegable. | [NN formularios](https://www.nngroup.com/articles/web-form-design/) |
| UX-28 | Sin botón de borrar todo. | [NN formularios](https://www.nngroup.com/articles/web-form-design/) |

## Ventanas y paneles
| Clave | Regla | Fuente |
|---|---|---|
| UX-30 | En celular, hoja desde abajo que bloquea lo de atrás. En escritorio, panel a la derecha y la página sigue usable. | [M3 panel lateral](https://m3.material.io/components/side-sheets/guidelines), [M3 hoja inferior](https://m3.material.io/components/bottom-sheets/guidelines) |
| UX-31 | Siempre hay un botón de cerrar visible; también cierran el gesto de atrás, Escape y tocar afuera. | [NN hoja inferior](https://www.nngroup.com/articles/bottom-sheet/), [M3 panel lateral](https://m3.material.io/components/side-sheets/guidelines) |
| UX-32 | Al cerrar se vuelve justo a donde se estaba. Nunca una ventana encima de otra. | [HIG hojas](https://developer.apple.com/design/human-interface-guidelines/sheets), [NN hoja inferior](https://www.nngroup.com/articles/bottom-sheet/) |
| UX-33 | Una hoja es para algo corto. Un proceso largo va en su propia página. | [NN hoja inferior](https://www.nngroup.com/articles/bottom-sheet/), [HIG hojas](https://developer.apple.com/design/human-interface-guidelines/sheets) |
| UX-34 | La ventana que bloquea se reserva para prevenir un error grave o pedir algo indispensable para seguir. | [NN ventanas](https://www.nngroup.com/articles/modal-nonmodal-dialog/) |

## Chat y asistente con IA (Mila)
| Clave | Regla | Fuente |
|---|---|---|
| UX-40 | El chat lo abre el viajero. No se abre solo, no flota tapando contenido y no insiste. | [BAY chat](https://baymard.com/blog/live-chat-usability-issues) |
| UX-41 | El acceso está a la vista en la ficha y en la compra, y dice claro qué es. | [NN chat](https://www.nngroup.com/articles/chat-ux/) |
| UX-42 | Se dice desde el inicio que es una IA. Nunca se hace pasar por persona. | [HIG IA](https://developer.apple.com/design/human-interface-guidelines/generative-ai), [NN chat](https://www.nngroup.com/articles/chat-ux/) |
| UX-43 | Se ofrecen preguntas de ejemplo que muestren lo que sí sabe hacer. | [HIG IA](https://developer.apple.com/design/human-interface-guidelines/generative-ai) |
| UX-44 | No se le vuelve a preguntar lo que ya eligió o ya escribió. | [NN chat](https://www.nngroup.com/articles/chat-ux/) |
| UX-45 | Si la plática se corta, se retoma sin empezar de cero. | [NN chat](https://www.nngroup.com/articles/chat-ux/) |
| UX-46 | Los mensajes de cada quien se distinguen a simple vista. | [NN chat](https://www.nngroup.com/articles/chat-ux/) |
| UX-47 | La IA pide confirmación antes de algo que no se puede deshacer, como comprar o cancelar. La compra también se puede terminar sin ella. | [HIG IA](https://developer.apple.com/design/human-interface-guidelines/generative-ai) |
| UX-48 | Respuestas concretas y sin saludos de relleno: primero solo lo que se preguntó. Varios puntos van en lista con viñetas, no en un párrafo. | [NN chat](https://www.nngroup.com/articles/chat-ux/), [NN respuestas cortas](https://www.nngroup.com/articles/less-chat-more-answer/) |
| UX-49 | Después de contestar se ofrecen las preguntas que siguen, para tocarlas. El detalle que no se pidió va ahí, no en la respuesta. | [NN respuestas cortas](https://www.nngroup.com/articles/less-chat-more-answer/) |

## Celular
| Clave | Regla | Fuente |
|---|---|---|
| UX-50 | El teclado ocupa cerca de la mitad de la pantalla: cada etiqueta se entiende sola, sin leer el título de la sección. | [BAY celular](https://baymard.com/blog/mobile-checkout) |
| UX-51 | Cada campo abre su teclado: correo, teléfono o números. | [BAY celular](https://baymard.com/blog/mobile-checkout) |
| UX-52 | La aclaración va junto al campo donde surge la duda, no al inicio de la página. | [BAY celular](https://baymard.com/blog/mobile-checkout) |
| UX-53 | Nada fijo tapa contenido o sugerencias. | [BAY chat](https://baymard.com/blog/live-chat-usability-issues) |

## Espera
| Clave | Regla | Fuente |
|---|---|---|
| UX-60 | Hasta 1 segundo, sin aviso especial. De 2 a 10 segundos, animación con texto de lo que pasa. Más de 10, avance o tiempo estimado y forma de salir. | [NN tiempos](https://www.nngroup.com/articles/response-times-3-important-limits/), [NN avance](https://www.nngroup.com/articles/progress-indicators/) |
| UX-61 | Un «Cargando…» quieto no basta, y tampoco pedir que no se vuelva a tocar: el botón muestra que ya se recibió. | [NN avance](https://www.nngroup.com/articles/progress-indicators/) |

## Ficha de producto
| Clave | Regla | Fuente |
|---|---|---|
| UX-103 | El texto propio que complementa al del proveedor va en su sección, con título, debajo de la descripción: ni mezclado en ella ni escondido en otra página. | [BAY descripciones](https://baymard.com/research-articles/product-descriptions), [BAY subpáginas](https://baymard.com/blog/avoid-using-subpages) |

## Lectura y contraste
| Clave | Regla | Fuente |
|---|---|---|
| UX-70 | Contraste mínimo de 4.5:1 en texto y 3:1 en texto grande, bordes de control y foco. | [WCAG 2.2](https://www.w3.org/TR/WCAG22/) (1.4.3, 1.4.11) |
| UX-71 | Los títulos van en orden, sin saltar niveles. | [M3 estructura](https://m3.material.io/foundations/designing/structure) |

## Buscador (REQ-11820)
| Clave | Regla | Fuente |
|---|---|---|
| UX-80 | Toda página que se publica se puede encontrar desde el buscador, y la sugerencia abre directo esa página. | Adri, 22-12-2026; [NN sugerencias](https://www.nngroup.com/articles/site-search-suggestions/) |
| UX-81 | Máximo 10 renglones en computadora y de 4 a 8 en celular (aquí, 7), contando «Ver todos los resultados». | [BAY sugerencias](https://baymard.com/research-articles/autocomplete-design) |
| UX-82 | Cada tipo de sugerencia va bajo su propio rótulo, y un mismo tipo no se parte en dos. | [NN secciones](https://www.nngroup.com/articles/suggested-employee-search/) |
| UX-83 | Ningún grupo se queda fuera por el tope: destinos, atracciones, actividades, tours y guías, de lo general a lo particular. | Criterio nuestro a partir de UX-81 y UX-82 |
| UX-84 | La sugerencia dice de dónde es (ciudad o país), con un estilo distinto al del nombre. También cada tour, salvo que su título ya lo diga. | [NN sugerencias](https://www.nngroup.com/articles/site-search-suggestions/), [BAY sugerencias](https://baymard.com/research-articles/autocomplete-design) |
| UX-85 | Se resalta lo escrito cuando las sugerencias lo traen en cualquier lugar del nombre (nuestro caso). Si solo completan lo escrito, se resalta lo que falta. | [NN sugerencias](https://www.nngroup.com/articles/site-search-suggestions/) |
| UX-86 | Sin adornos ni barra de desplazamiento dentro de la lista, y la página de atrás se oscurece. | [BAY sugerencias](https://baymard.com/research-articles/autocomplete-design) |
| UX-87 | En celular nada compite con las sugerencias: si no caben, el buscador sube. | [BAY sugerencias](https://baymard.com/research-articles/autocomplete-design) |
| UX-88 | La lista cierra con «Ver todos los resultados»: la mayoría prefiere ver y comparar la lista completa. No se ofrece si ese listado saldría vacío. | [NN sugerencias](https://www.nngroup.com/articles/site-search-suggestions/) |
| UX-89 | En celular el botón de buscar va junto al campo, se ve siempre y ninguna lista lo tapa. El teclado muestra «Buscar». | [BAY botón de buscar](https://baymard.com/research-articles/mobile-search-submit-button) |
| UX-90 | Las flechas recorren la lista, la opción activa se sombrea con claridad y su texto pasa al campo para seguir escribiendo. Escape regresa a lo escrito y la flecha abajo vuelve a abrir. | [BAY sugerencias](https://baymard.com/research-articles/autocomplete-design), [W3C combobox](https://www.w3.org/WAI/ARIA/apg/patterns/combobox/) |
| UX-91 | El campo de búsqueda lleva botón para borrar, separado del de buscar. | [HIG búsqueda](https://developer.apple.com/design/human-interface-guidelines/search-fields) |
| UX-92 | Se elige al soltar, no al presionar: si el dedo se mueve fuera, no pasa nada. | [WCAG 2.2](https://www.w3.org/TR/WCAG22/) (2.5.2) |
| UX-93 | Sin corrección automática en campos con nombres de lugares, porque el teclado los cambia mal. | [BAY teclado](https://baymard.com/research-articles/mobile-touch-keyboards) |
| UX-94 | En celular las sugerencias son solo texto, y un título largo ocupa dos renglones en vez de cortarse. | [NN sugerencias](https://www.nngroup.com/articles/site-search-suggestions/), [BAY sugerencias](https://baymard.com/research-articles/autocomplete-design) |
| UX-95 | El lector de pantalla anuncia cuántas sugerencias hay y a qué grupo pertenece cada una. | [WCAG 2.2](https://www.w3.org/TR/WCAG22/) (4.1.3, 1.3.1) |
| UX-96 | Un error de dedo no deja la búsqueda en cero: se corrige a la palabra más cercana del catálogo y se dice qué se buscó. | [NN sugerencias](https://www.nngroup.com/articles/site-search-suggestions/), [BAY sin resultados](https://baymard.com/research-articles/no-results-page) |

## Páginas de lista (REQ-11799)
| Clave | Regla | Fuente |
|---|---|---|
| UX-103 | Lo que el cliente vino a ver (los tours) va primero; los enlaces a otras páginas van después. La primera pantalla se lleva cerca del 57 % del tiempo de lectura. | [NN atención y desplazamiento](https://www.nngroup.com/articles/scrolling-and-attention/) |

## Cancelación y moneda
| Clave | Regla | Fuente |
|---|---|---|
| UX-99 | Con la fecha ya elegida, el límite para cancelar sin cargo se dice con día y hora local; el viajero no hace la cuenta. Sin hora de salida, solo el plazo del proveedor. | [NN 10 principios](https://www.nngroup.com/articles/ten-usability-heuristics/) (5 y 6: evitar errores y no obligar a recordar) |
| UX-100 | Si el total se ve en otra moneda, junto a él va el monto y la moneda en que se cobra. | [NN 10 principios](https://www.nngroup.com/articles/ten-usability-heuristics/) (1: nada con consecuencias sin avisar), REQ-11837 |
| UX-101 | Un precio por grupo dice siempre cuántas personas cubre («en total · De 1 a 7 personas»; «por grupo» no se entiende, PO 24-12-2026) y, en el paso de personas, que de 1 a ese cupo se paga lo mismo. | [NN 10 principios](https://www.nngroup.com/articles/ten-usability-heuristics/) (2: hablar como el usuario), REQ-12334 |
