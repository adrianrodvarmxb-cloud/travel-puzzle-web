// REQ-11008 (lote 01). npx vitest run src/proveedores/contacto.req11008-l01.test.ts
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { atenderContacto } from "./contacto";
import { consultar, apartarEnvio, type Apartado } from "./lib/consulta";

const ahora = "2026-11-12T15:00:00Z";

// REQ-3447
describe("REQ-3447: gate G1 = A, Mila y la revisión cada 6 h se consultan por una lista privada", () => {
  it("REQ-3447: la lista vive en una tabla privada de la base del sitio (ProveedorContacto, migración 0027)", () => {
    const sql = readFileSync("migrations/0027_proveedores_mila.sql", "utf8");
    expect(sql).toMatch(/CREATE TABLE IF NOT EXISTS "ProveedorContacto"/);
  });

  it("REQ-3447: lo que aparta Mila en la lista frena a la revisión cada 6 h, y el acceso a la lista exige el secreto", async () => {
    const lista: Apartado[] = [apartarEnvio("mila", "exotic", "2026-11-12T09:00:00Z")];
    expect(consultar(lista, "revision6h", "exotic", ahora).ok).toBe(false);
    const repo = { listar: async (id: string) => lista.filter((a) => a.proveedorId === id), apartar: async () => {}, liberar: async () => {} };
    const sinLlave = await atenderContacto({ autorizacion: "Bearer otro", metodo: "GET", proveedor: "exotic" }, { repo, ahora, secreto: "s3", encendido: true });
    expect(sinLlave.status).toBe(401);
    const conLlave = await atenderContacto({ autorizacion: "Bearer s3", metodo: "GET", proveedor: "exotic" }, { repo, ahora, secreto: "s3", encendido: true });
    expect(conLlave).toMatchObject({ status: 200, cuerpo: { ok: false } });
  });
});
