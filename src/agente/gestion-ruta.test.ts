// REQ-11192 / REQ-11193: la ruta de gestión de Mila tras su bandera, la llave y la validación. npx vitest run src/agente/gestion-ruta.test.ts
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { readFileSync } from "node:fs";
import { NextRequest } from "next/server";
import { gestionEncendida, dineroEncendido } from "@/agente/lib/cliente";

import { expandirWrangler } from "@/site/lib/banderas";
const { POST } = await import("@/app/api/agente/gestion/route");
const LLAVE = "k".repeat(32);
const req = (body: unknown, llave: string | null = LLAVE) => new NextRequest("https://travelpuzzle.com.mx/api/agente/gestion", {
  method: "POST", body: JSON.stringify(body), headers: { "content-type": "application/json", ...(llave ? { authorization: `Bearer ${llave}` } : {}) },
});
const env = process.env as Record<string, string | undefined>;
beforeEach(() => { env.AGENTE_API_ENABLED = "true"; env.AGENTE_TOKEN = LLAVE; env.AGENTE_GESTION_ON = "true"; });
afterEach(() => { delete env.AGENTE_API_ENABLED; delete env.AGENTE_TOKEN; delete env.AGENTE_GESTION_ON; });

describe("REQ-11192: POST /api/agente/gestion", () => {
  it("REQ-11192: con AGENTE_GESTION_ON apagada no existe (404)", async () => {
    env.AGENTE_GESTION_ON = "false";
    expect((await POST(req({ folio: "SOL-1", accion: "cancelar" }))).status).toBe(404);
  });
  it("REQ-11192: sin llave: 401", async () => {
    expect((await POST(req({ folio: "SOL-1", accion: "cancelar" }, null))).status).toBe(401);
  });
  it("REQ-11192: acción desconocida o reembolso aprobado sin nota del PO: 400", async () => {
    expect((await POST(req({ folio: "SOL-1", accion: "reembolsar" }))).status).toBe(400);
    expect((await POST(req({ folio: "SOL-1", accion: "cancelar", poAprobado: true }))).status).toBe(400);
  });
  it("REQ-11193: poAprobado con la llave del agente pero sin la llave del PO: 403 (Mila no puede aprobar un reembolso)", async () => {
    env.AGENTE_PO_TOKEN = "p".repeat(32);
    try {
      expect((await POST(req({ folio: "SOL-1", accion: "cancelar", poAprobado: true, poNota: "ok del PO" }))).status).toBe(403);
      const otra = new NextRequest("https://travelpuzzle.com.mx/api/agente/gestion", { method: "POST", body: JSON.stringify({ folio: "SOL-1", accion: "cancelar", poAprobado: true, poNota: "ok del PO" }),
        headers: { "content-type": "application/json", authorization: `Bearer ${LLAVE}`, "x-po-autorizacion": `Bearer ${"x".repeat(32)}` } });
      expect((await POST(otra)).status).toBe(403);
    } finally { delete env.AGENTE_PO_TOKEN; }
    // Sin el secreto cargado, nadie puede aprobar.
    expect((await POST(req({ folio: "SOL-1", accion: "cancelar", poAprobado: true, poNota: "ok del PO" }))).status).toBe(403);
  });
  it("REQ-11192/11193: las banderas se leen como \"true\" exacto", () => {
    expect(gestionEncendida({ AGENTE_GESTION_ON: "true" })).toBe(true);
    expect(gestionEncendida({ AGENTE_GESTION_ON: "1" })).toBe(false);
    expect(dineroEncendido({ AGENTE_DINERO_ON: "true" })).toBe(true);
    expect(dineroEncendido({})).toBe(false);
  });
  it("REQ-11208: AGENTE_GESTION_ON encendida", () => {
    const w = expandirWrangler(readFileSync("wrangler.jsonc", "utf8"));
    expect(w).toMatch(/"AGENTE_GESTION_ON": "true",/);
  });
  // REQ-11230 (reemplaza la parte «AGENTE_DINERO_ON apagada» de REQ-11208): el PO eligió «Sí, solo liberar» (11-12-2026).
  it("REQ-11230: AGENTE_DINERO_ON encendida: Mila libera retenciones; el reembolso sigue pidiendo el botón del PO", () => {
    const w = expandirWrangler(readFileSync("wrangler.jsonc", "utf8"));
    expect(w).toMatch(/"AGENTE_DINERO_ON": "true",/);
  });
});
