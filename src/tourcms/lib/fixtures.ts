/**
 * REQ-11174 · Respuestas de TourCMS para las pruebas.
 * shortcut: SHOW_TOUR_DOC es el ejemplo oficial de la documentación de Show Tour (tourcms.com/support/api/mp/tour_show.php,
 * recortado a new_booking); se reemplaza por una respuesta real del canal de prueba 3930 en cuanto haya llave (lección M4).
 */
export const SHOW_TOUR_DOC = `<response><error>OK</error><tour><tour_id>1</tour_id><new_booking><people_selection>
<rate><label_1>People</label_1><label_2 /><minimum>1</minimum><maximum>10</maximum><rate_id>r1</rate_id><agecat>a</agecat><agerange_min>7</agerange_min><agerange_max>100</agerange_max><from_price>50.00</from_price><rate_code /></rate>
<rate><label_1>Child</label_1><label_2 /><minimum>1</minimum><maximum>10</maximum><rate_id>r2</rate_id><agecat>c</agecat><agerange_min>0</agerange_min><agerange_max>6</agerange_max><from_price>50.00</from_price><rate_code /></rate>
<rate><label_1>Sin id</label_1><rate_id></rate_id></rate>
</people_selection><date_selection><date_type>DATE</date_type></date_selection></new_booking></tour></response>`;
