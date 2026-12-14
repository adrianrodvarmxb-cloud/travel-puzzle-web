-- REQ-10669 / REQ-10676 (plan docs/plan-actualizacion-diaria-2026-11.md, ola D4; gate G-D4 «Recalcular al publicar»):
-- clasificación GUARDADA de cada tour, UNA fila por experiencia que se sobrescribe (UPSERT). A diferencia de
-- ExperienceTaxonomy (0017: una fila por término y por corrida, ~50 mil filas por corrida, INC-015), esta tabla nunca
-- crece más que el número de tours: el recálculo reescribe la misma fila solo si cambió la versión de las reglas o el dato.
-- No toca Tour, TourTranslation, Trip ni las tablas de la 0017/0023. Solo crea tablas e índices.
-- CANDADO: la aplica el coordinador con su respaldo, después de la 0044 y la 0045. Plan de regreso: las tablas son nuevas;
-- con TAXONOMY_SYNC_ENABLED sin el valor «guardar» nadie las lee ni las escribe (no hace falta borrarlas).

CREATE TABLE IF NOT EXISTS "ExperienceClass" (
  "experienceKind"  TEXT NOT NULL CHECK ("experienceKind" IN ('tour','trip')),
  "experienceId"    TEXT NOT NULL,            -- Tour.id (id de Travel Puzzle, nunca el del proveedor)
  "version"         TEXT NOT NULL,            -- diccionario + mapeos + gates + firma de las reglas (src/taxonomy/lib/stored.ts)
  "inputHash"       TEXT NOT NULL,            -- huella del dato con que se clasificó; '' = invalidada (se recalcula)
  "sourceUpdatedAt" TEXT,                     -- Tour.updatedAt leído al clasificar (la página lo compara)
  "formato"         TEXT NOT NULL,
  "seccion"         TEXT NOT NULL,
  "guiaEnPersona"   INTEGER NOT NULL DEFAULT 0 CHECK ("guiaEnPersona" IN (0,1)),
  "temas"           TEXT NOT NULL DEFAULT '[]',   -- JSON de slugs
  "atributos"       TEXT NOT NULL DEFAULT '[]',   -- JSON de slugs
  "computedAt"      TEXT NOT NULL,
  PRIMARY KEY ("experienceKind","experienceId")
);
CREATE INDEX IF NOT EXISTS "ExperienceClass_version" ON "ExperienceClass" ("version");

-- Bitácora de cada pasada del recálculo guardado: una por sync exitoso o por publicación con reglas nuevas.
CREATE TABLE IF NOT EXISTS "ExperienceClassPass" (
  "id"          TEXT PRIMARY KEY,
  "startedAt"   TEXT NOT NULL,
  "finishedAt"  TEXT,
  "version"     TEXT NOT NULL,
  "cursor"      TEXT NOT NULL DEFAULT '',      -- último Tour.id revisado ('~' = ya no quedan)
  "status"      TEXT NOT NULL DEFAULT 'running' CHECK ("status" IN ('running','done','aborted')),
  "written"     INTEGER NOT NULL DEFAULT 0,    -- filas reescritas (cambió versión o dato)
  "skipped"     INTEGER NOT NULL DEFAULT 0,    -- tours que ya estaban al día
  "mismatches"  INTEGER NOT NULL DEFAULT 0,    -- G-D4: diferencias guardado contra memoria en la muestra de cierre
  "note"        TEXT
);
CREATE INDEX IF NOT EXISTS "ExperienceClassPass_status" ON "ExperienceClassPass" ("status","startedAt");
