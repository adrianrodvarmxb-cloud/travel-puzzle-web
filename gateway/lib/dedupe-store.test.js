import { describe, it, expect } from "vitest";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createDedupe } from "./dedupe.js";
import { createFileStore } from "./dedupe-store.js";

const ok = { status: 200, json: { data: { refNumber: "R1" } } };

describe("REQ-11058: el dedupe de reservas sobrevive un reinicio de la pasarela", () => {
  it("REQ-11058: una respuesta buena se guarda en archivo y otra instancia (tras reiniciar) la repite sin llamar a FREETOUR", async () => {
    const file = join(mkdtempSync(join(tmpdir(), "dedupe-")), "dedupe.json");
    let t = 1_000;
    const a = createDedupe({ now: () => t, store: createFileStore(file) });
    await a.run("k1", async () => ok);
    expect(JSON.parse(readFileSync(file, "utf8"))).toHaveLength(1);
    const b = createDedupe({ now: () => t, store: createFileStore(file) });
    let llamadas = 0;
    const r = await b.run("k1", async () => { llamadas++; return ok; });
    expect(r).toEqual({ res: ok, replayed: true });
    expect(llamadas).toBe(0);
  });
  it("REQ-11058: lo vencido (más de 24 h) no se carga, y un archivo dañado no tumba la pasarela", async () => {
    const file = join(mkdtempSync(join(tmpdir(), "dedupe-")), "dedupe.json");
    let t = 1_000;
    await createDedupe({ now: () => t, store: createFileStore(file) }).run("k1", async () => ok);
    t += 25 * 3600_000;
    const b = createDedupe({ now: () => t, store: createFileStore(file) });
    expect(b.size()).toBe(0);
    const roto = join(mkdtempSync(join(tmpdir(), "dedupe-")), "dedupe.json");
    writeFileSync(roto, "{no es json");
    expect(createDedupe({ store: createFileStore(roto) }).size()).toBe(0);
  });
});
