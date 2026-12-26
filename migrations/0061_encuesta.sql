-- REQ-11905: respuestas anónimas de la encuesta de viajes 2027 (/encuesta). Sin nombre, correo, teléfono ni IP.
-- Solo agrega una tabla. Plan de regreso: DROP TABLE "EncuestaRespuesta".
CREATE TABLE IF NOT EXISTS "EncuestaRespuesta" (
  "id"         TEXT PRIMARY KEY,                       -- UUID que crea el navegador: un reintento no duplica
  "encuesta"   TEXT NOT NULL,
  "respuestas" TEXT NOT NULL CHECK (json_valid("respuestas")),
  "origen"     TEXT NOT NULL DEFAULT 'directo',        -- canal de la invitación (utm_source), para el método del informe
  "createdAt"  TEXT NOT NULL
);
