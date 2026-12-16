---
asunto: Re: [Travel Puzzle] - Confirmación de implementación API & Acuerdos Comerciales
idioma: es
---
Hola Hernán:

Gracias por la explicación del OX2508 en modo test. Te confirmo que ya hicimos reservas en producción y las cancelamos, para que las revises:

1. OX2517 (Cementerio de la Recoleta, 17 de diciembre): confirmada y cancelada el 12 de diciembre; CancelBooking respondió «00 CancelBooking OK».
2. OX2518 (mismo tour, con LanguageCode ESP): confirmada y cancelada el 12 de diciembre, también con «00 CancelBooking OK».
3. OX2528 (Recoleta, 15 de diciembre 15:30): reserva hecha desde nuestro sitio como cliente y cancelada el 12 de diciembre.

Te pido ayuda con un error. GetBookingDetails nos responde HTTP 500 «InternalServerError» al consultar la OX2528, igual si mandamos solo el BookingConfirmation, el BookingConfirmation con el BookingReference, o solo el BookingReference. La traza que devuelve es:

System.Data.RBTree`1.GetNodeByIndex(Int32 userIndex)
en TangolApi.Funciones.ObtenerCodigoDeAgenciaPorEamil(String email, SqlConnection connTangol), Funciones.vb línea 410
en TangolApi.Servicios.GetTourBookingDetails(GetBookingDetailsRequest Request, String token), Servicios.vb línea 1264
en TangolApi.Controllers.TourController.GetBookingDetails(GetBookingDetailsRequest req), TourController.vb línea 590

Por la traza, parece que no encuentra la agencia asociada al correo de nuestra cuenta. Usamos la misma cuenta y el mismo token con los que MakeBooking y CancelBooking sí funcionan. La última prueba fue el 15 de diciembre.

Nos importa porque antes de cada aviso al viajero consultamos el estado de su reserva con GetBookingDetails, para no escribirle por una reserva cancelada. ¿Lo pueden revisar? Si hace falta algún dato de nuestra cuenta o una prueba de nuestro lado, nos dices.
