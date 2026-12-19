# Cola de complementos por Travelpayouts (18-12-2026)

Petición de Adri (18-12, 14:11 UTC). Todos van por el mismo patrón que Airalo, Go City y GetTransfer (PR #1422): liga `tp.media/r?marker=800669&trs=595791&p=<p>&u=<url>&campaign_id=<id>`, SubID `800669.carrito_pieza`, sin bandera nueva, sin secretos, una pieza por PR con su prueba REQ.

`campaign_id` y comisión leídos en el panel (Programas, proyecto 595791, 18-12). El `p` de cada uno sale del generador de ligas al construirlo.

| Orden | REQ | Programa | campaign_id | Comisión · cookie | Dónde sale | Forma |
|---|---|---|---|---|---|---|
| 1 | REQ-11550 | Tiqets | 89 | 3.5–8 % · 30 d | Carrusel, tarjeta de entradas, ciudades sin Go City | Deeplink con mapa ciudad → página de Tiqets (como Go City) |
| 2 | REQ-11552 | Welcome Pickups | 627 | 8–9 % · 45 d | /traslados y respaldo en el carrusel si Kiwitaxi no da inventario | Tarjeta de hub (como GetTransfer) + deeplink por ciudad |
| 3 | REQ-11555 | Yesim (recomendado) o Saily | 224 / 629 | 18 % · 90 d / 15 % | Carrusel eSIM solo donde Airalo no vende | Adaptador eSIM detrás de Airalo en `chooseAction` |
| 4 | REQ-11554 | Radical Storage | 209 | 8 % | Carrusel, día de llegada o de salida | Categoría nueva `luggage` en el registro + deeplink por ciudad |
| 5 | REQ-11553 | Compensair / AirHelp | 86 / 120 | €5–12 fijo / 15–16.6 % | Ficha, solo con `flightsIncluded` o adicional `internal-flight` | Tarjeta en la ficha; texto sin prometer compensación |
| 6 | REQ-11551 | Klook | 137 | 2–5 % · 7–30 d | Carrusel de entradas solo sin tour propio, Tiqets ni Go City | Deeplink; nunca desplaza tours del catálogo |

Notas
- Kiwitaxi ya está en código; su `campaign_id=1` coincide con el panel (programa 1).
- Yesim sobre Saily: mayor comisión y cookie de 90 días; se confirma que venda el país antes de mostrarlo.
- Compensair/AirHelp: es reclamación de derechos del pasajero, no seguro; aun así el texto solo invita a revisar si corresponde.
- Seguros, Viator, GYG, Omio y 12Go siguen bloqueados en Travelpayouts hasta 1,000 visitas/mes × 3 meses.

## Ligas del generador (19-12-2026)

`p` y `campaign_id` leídos en el generador de ligas del panel (Full link): Tiqets p=2074 c=89 · Klook p=4110 c=137 · Welcome Pickups p=8919 c=627 · Yesim p=5998 c=224 · Radical Storage p=5867 c=209 · Compensair p=4129 c=86 · AirHelp p=9139 c=120. Ya en `PROGRAMS` de `src/cart/adapters/travelpayouts.ts`.

Tiqets (REQ-11550): de las 609 ciudades del catálogo (sitemap-destinos, 19-12), 146 tienen página propia en Tiqets (búsqueda en tiqets.com/es que redirige a `atracciones-<ciudad>-c<id>`). Se quitaron 3 homónimas de otro país (Cuenca de Ecuador, Granada de Nicaragua y Lagos de Nigeria).

## Fuera de Travelpayouts (Adri, 18-12, 14:57 UTC)

Búsqueda en correo (todas las carpetas, 18-12): sin hilos de seguimiento con Holafly, Assist Card ni Terrawind; solo promociones y un envío masivo de terceros.

| REQ | Programa | Estado al 18-12 | Siguiente paso |
|---|---|---|---|
| REQ-11568 | Holafly (eSIM) | Solicitud enviada al programa B2B por Impact (comercial@, sin datos de cobro) | Esperar aprobación y liga; comparar con Yesim |
| REQ-11569 | Assist Card (seguro) | Formulario «Vende Assist Card» MX enviado; su programa en Awin es de España | Esperar respuesta; solo liga de afiliado |
| REQ-11570 | Terrawind (seguro) | Sin programa de afiliados publicado; su formulario falla por su reCAPTCHA | Correo de Mila (candado de 9 pasos) a su contacto comercial |



## Yesim (19-12-2026, REQ-11555)

Airalo vende los 105 países del catálogo salvo Cuba (revisado con curl a `airalo.com/es/<país>-esim`; Macedonia del Norte y Macao necesitaban el slug `macedonia` y `macao`). Yesim sí vende Cuba (`yesim.app/es/country/cuba/` 200), así que entra solo ahí, detrás de Airalo en `chooseAction`. Saily queda sin usar.
