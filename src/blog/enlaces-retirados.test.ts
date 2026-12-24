import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

// Destino Colombia quedó oculto el 24-12-2026 por tarifa vencida (REQ-11963): sus fichas dan 404 y sus precios ya no valen.
it.each(["src/blog/content/diario.json", "src/blog/content/pilares.ts", "src/destinations/content/guias.json"])(
  "REQ-11963: %s no enlaza viajes ocultos de Destino Colombia", (f) => {
    expect(readFileSync(f, "utf8")).not.toMatch(/-dco-co-c\d/);
  });
