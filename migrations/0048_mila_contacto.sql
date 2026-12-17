-- INC-039 / REQ-11471 (PO, 16-12-2026: «la primera vez que Mila le escribe a alguien se debe presentar»).
-- A quién ya se presentó Mila por correo. Solo crea una tabla nueva: no toca ninguna otra.
-- Sin esta tabla, src/notifications/mila-envio.ts presenta a Mila en cada correo (nunca deja de presentarse).
CREATE TABLE IF NOT EXISTS "MilaContacto" (
  "correo"       TEXT PRIMARY KEY,   -- en minúsculas
  "presentadaEn" TEXT NOT NULL       -- ISO UTC del primer correo con la presentación
);
