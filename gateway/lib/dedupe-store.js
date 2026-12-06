// REQ-11058: guarda en un archivo JSON las respuestas buenas del dedupe para que un reinicio de la app en cPanel no
// olvide los intentos de las últimas 24 h. Escritura atómica (archivo temporal + rename). Un archivo dañado se ignora.
import { readFileSync, writeFileSync, renameSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";

// REQ-11058
export function createFileStore(file) {
  return {
    load() {
      try {
        const rows = JSON.parse(readFileSync(file, "utf8"));
        return Array.isArray(rows) ? rows.filter((r) => Array.isArray(r) && typeof r[0] === "string" && typeof r[1]?.at === "number") : [];
      } catch {
        return [];
      }
    },
    save(rows) {
      try {
        mkdirSync(dirname(file), { recursive: true });
        const tmp = `${file}.tmp`;
        writeFileSync(tmp, JSON.stringify(rows));
        renameSync(tmp, file);
      } catch (e) {
        console.error(JSON.stringify({ event: "dedupe_store_error", message: e?.message }));
      }
    },
  };
}
