// REQ-11266: el correo entrante también lee las respuestas a solicitudes de reserva (sin cambiar lo demás).
import { describe, expect, it } from "vitest";
import { procesarEntrante, type CorreoEntrante } from "./entrante";
import type { ProveedoresRepo } from "./repository";

const repo = { yaRegistrado: async () => false, todos: async () => [] } as unknown as ProveedoresRepo;
const correo = (x: Partial<CorreoEntrante> = {}): CorreoEntrante => ({
  messageId: "<r@x>", fecha: "2026-12-12T08:00:00Z", de: "spain@exoticescapes.co.in", para: ["comercial@travelpuzzle.com.mx"], cc: [],
  asunto: "Re: [TP-SOL-20261211-ABCD] Solicitud de reserva", texto: "No availability, sorry", adjuntos: [],
  encabezados: { "In-Reply-To": "<m1@resend.dev>", References: "<a@x> <m1@resend.dev>" }, ...x,
});

describe("respuesta a una solicitud de reserva en el correo entrante (REQ-11266)", () => {
  it("REQ-11266: pasa asunto, texto, In-Reply-To y References al gancho; el resultado de siempre no cambia", async () => {
    const vistos: unknown[] = [];
    const r = await procesarEntrante(correo(), { repo, subir: async () => {}, reserva: async (m) => { vistos.push(m); } });
    expect(r).toEqual({ estado: "sin_proveedor" });
    expect(vistos).toEqual([{ de: correo().de, asunto: "Re: [TP-SOL-20261211-ABCD] Solicitud de reserva", texto: "No availability, sorry", inReplyTo: "<m1@resend.dev>", references: ["<a@x>", "<m1@resend.dev>"] }]);
  });

  it("REQ-11266: no lee nuestras copias, respuestas automáticas ni correos con autenticación fallida; un fallo del gancho no tumba nada", async () => {
    const vistos: unknown[] = [];
    const reserva = async (m: unknown) => { vistos.push(m); };
    await procesarEntrante(correo({ de: "comercial@travelpuzzle.com.mx" }), { repo, subir: async () => {}, reserva });
    await procesarEntrante(correo({ encabezados: { "Auto-Submitted": "auto-replied" } }), { repo, subir: async () => {}, reserva });
    await procesarEntrante(correo({ encabezados: { "Authentication-Results": "mx; dmarc=fail" } }), { repo, subir: async () => {}, reserva });
    expect(vistos).toEqual([]);
    const logs: string[] = [];
    const r = await procesarEntrante(correo(), { repo, subir: async () => {}, log: (m) => logs.push(m), reserva: async () => { throw new Error("D1 caída"); } });
    expect(r).toEqual({ estado: "sin_proveedor" });
    expect(logs[0]).toContain("D1 caída");
  });
});
