INSERT INTO "Country"(id,code,iso2,translations) VALUES (9001,'mexico-prueba','ZZ','{"es":"México","en":"Mexico"}');
INSERT INTO "City"(id,countryId,translations) VALUES (9001,9001,'{"es":"Ciudad de México","en":"Mexico City"}');
INSERT INTO "Tour"(id,externalId,providerId,providerTitle,priceValue,priceCurrency,duration,categoryId,cityId,countryId,meetingPoint,includes,images,updatedAt) VALUES ('tour-prueba-req300',990001,'freetour','Guías de prueba',0,'EUR','2:30',1,9001,9001,'{"title":{"es":"Zócalo, frente a la Catedral Metropolitana"},"coordinates":"19.4326,-99.1332"}','[]','[]',CURRENT_TIMESTAMP);
INSERT INTO "TourTranslation"(id,tourId,language,title,url) VALUES ('tt-req300-es','tour-prueba-req300','es','Free tour por el Centro Histórico (RESERVA DE PRUEBA)','/x');
INSERT INTO "FreetourBooking"(refNumber,tourExternalId,eventId,adults,children,price,email,firstName,lastName,eventDate,eventUtcDate,language,status,manageToken,updatedAt) VALUES
('PRUEBA-ACTIVA',990001,880001,2,1,0,'prueba@example.com','Prueba','Activa','2026-12-28 10:00','2026-12-28T16:00:00Z','Spanish','active','req300pruebaActiva0001',CURRENT_TIMESTAMP),
('PRUEBA-CANCEL',990001,880002,2,0,0,'prueba@example.com','Prueba','Cancelada','2026-12-29 10:00','2026-12-29T16:00:00Z','Spanish','canceled','req300pruebaCancelada01',CURRENT_TIMESTAMP);
