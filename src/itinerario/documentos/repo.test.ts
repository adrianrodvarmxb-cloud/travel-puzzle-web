import { describe, expect, it } from "vitest";
import { createDocumentos } from "./repo";

function bucket() {
  const m = new Map<string, Uint8Array>();
  return {
    m,
    put: async (k: string, v: Uint8Array) => { m.set(k, v); },
    get: async (k: string) => (m.has(k) ? { arrayBuffer: async () => m.get(k)!.slice().buffer } : null),
    delete: async (k: string) => { m.delete(k); },
    list: async ({ prefix }: { prefix: string }) => ({ objects: [...m].filter(([k]) => k.startsWith(prefix)).map(([key, v]) => ({ key, size: v.length })), truncated: false }),
  };
}
const PDF = new TextEncoder().encode("%PDF-1.7 hola");

describe("REQ-12504: almacén de documentos", () => {
  it("REQ-12504: solo el dueño ve, baja y borra", async () => {
    const d = createDocumentos(bucket());
    expect(await d.subir("ana@example.com", "boleto.pdf", PDF, "2027-04-16")).toBe("ok");
    const [doc] = await d.listar("ana@example.com");
    expect(doc.nombre).toBe("boleto.pdf");
    expect(await d.listar("otro@example.com")).toEqual([]);
    expect(await d.leer("otro@example.com", doc.id)).toBeNull();
    await d.borrar("otro@example.com", doc.id);
    expect(await d.listar("ana@example.com")).toHaveLength(1);
    expect((await d.leer("ana@example.com", doc.id))?.tipo).toBe("application/pdf");
    await d.borrar("ana@example.com", doc.id);
    expect(await d.listar("ana@example.com")).toEqual([]);
  });
  it("REQ-12504: rechaza otros tipos, archivos grandes y más de 10", async () => {
    const d = createDocumentos(bucket());
    expect(await d.subir("a@x.com", "x.pdf", new TextEncoder().encode("<script>"), "2027-04-16")).toBe("tipo");
    expect(await d.subir("a@x.com", "x.pdf", new Uint8Array(8_000_001), "2027-04-16")).toBe("tamano");
    for (let i = 0; i < 10; i++) await d.subir("a@x.com", `${i}.pdf`, PDF, "2027-04-16");
    expect(await d.subir("a@x.com", "11.pdf", PDF, "2027-04-16")).toBe("lleno");
  });
  it("REQ-12504: la limpieza borra solo lo vencido", async () => {
    const d = createDocumentos(bucket());
    await d.subir("a@x.com", "viejo.pdf", PDF, "2027-01-01");
    await d.subir("a@x.com", "nuevo.pdf", PDF, "2027-06-01");
    expect(await d.limpiar("2027-02-01")).toBe(1);
    expect((await d.listar("a@x.com")).map((x) => x.nombre)).toEqual(["nuevo.pdf"]);
  });
});
