-- REQ-11533 (staging de carga): ficha REAL de Tangol (tour 48042, Cementerio de la Recoleta, opción 59269) copiada de
-- producción el 18-12-2026 en solo lectura, para la D1 LOCAL del staging. Solo catálogo público; la vigencia se
-- alarga a marzo de 2027 para que la carga tenga fechas. Uso: npx wrangler d1 execute DB --local --file <este archivo>
INSERT OR REPLACE INTO "Country" ("id","code","translations","iso2") VALUES (4,'AR','{"en":"Argentina","es":"Argentina"}','AR');
INSERT OR REPLACE INTO "City" ("id","countryId","translations","geonameid","slug","lat","lng","coordsSource")
VALUES (29,4,'{"en":"Buenos Aires","es":"Buenos Aires"}',3435910,'buenos-aires',-34.61315,-58.37723,'geonames');
INSERT OR REPLACE INTO "Tour" ("id","externalId","providerId","slug","providerTitle","priceValue","priceCurrency","duration","durationMinutes","titleImageURL","categoryId","rating","reviewsNumber","cityId","countryId","meetingPoint","includes","images","isActive","guideLanguages","departureDates","syncStatus","missingRuns","cancellationPolicy","availabilityRules","childAgeFrom","childAgeTo","infantAgeFrom","infantAgeTo","seasonMonths","updatedAt","createdAt")
VALUES ('a44975f9-7d07-4988-92f1-2de6ce7f5ad3',48042,'tangol','cementerio-de-la-recoleta-walking-tour','Tangol Tours',15,'USD','2 Horas',120,
'https://www.tangol.com/Fotos/Tours/cementerio-de-la-recoleta-walking-tour_48042_202606051743350.JPG',9000002,5,5,29,4,
'{"title":"Horario de salida: 15:30 hs. Punto de encuentro: Entrada principal del Cementerio de la Recoleta, Junín 1760, Buenos Aires.","coordinates":"","googlePlaceId":""}',
'["Tour guiado en inglés por el Cementerio de la Recoleta."]',
'["https://www.tangol.com/Fotos/Tours/cementerio-de-la-recoleta-walking-tour_48042_202606051743350.JPG"]',1,'["en"]','[]','active',0,'Términos Generales',
'{"options":[{"code":"59269","startTime":"15:30","operationDays":[1,2,3,4,5,6],"operationDaysRaw":"SSSSSSN","hoursBooking":48,"hoursCancelation":48}],"validity":[{"option":"59269","from":"2026-12-18","to":"2027-03-31"}],"blackouts":[]}',
3,9,0,2,'[1,2,3,4,5,6,7,8,9,10,11,12]','2026-12-18T15:04:14.461+00:00','2026-12-09T22:57:50.241+00:00');
INSERT OR REPLACE INTO "TourOption" ("id","tourId","code","description","startTime","currency","rackAdult","hoursBooking","hoursCancelation","updatedAt")
VALUES ('a44975f9-7d07-4988-92f1-2de6ce7f5ad3:59269','a44975f9-7d07-4988-92f1-2de6ce7f5ad3','59269','RECOLETA WALKING TOUR','15:30','USD',15,48,48,'2026-12-18T15:04:14.468+00:00');
INSERT OR REPLACE INTO "TourTranslation" ("id","tourId","language","title","brief","description","url")
VALUES ('82c62680-7a77-4a0b-99db-d7148e8156f6','a44975f9-7d07-4988-92f1-2de6ce7f5ad3','es','Cementerio De La Recoleta Walking Tour',
'Recorre uno de los cementerios más famosos del mundo.','<p>Tour guiado por el Cementerio de la Recoleta.</p>','/destinos/ar/buenos-aires');
