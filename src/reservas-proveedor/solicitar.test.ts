import { describe, expect, it } from "vitest";
import type { Correo } from "@/proveedores/lib/correo";
import { dbDePrueba, sembrar } from "./prueba-db";
import { createReservasRepo } from "./repo";
import { solicitarReserva, type DepsSolicitar } from "./solicitar";

const AHORA = new Date("2026-12-11T12:00:00.000Z");
const REF = "SOL-20261211-ABCD";

function armar(p: Parameters<typeof sembrar>[1] = {}, extra: Partial<DepsSolicitar> = {}) {
  const { db, sql } = dbDePrueba();
  sembrar(sql, p);
  const enviados: Correo[] = [];
  const borradores: Correo[] = [];
  const avisos: string[] = [];
  let n = 0;
  const deps: DepsSolicitar = {
    repo: createReservasRepo(db), ahora: AHORA, heldAt: AHORA, secreto: "s3creto", siteUrl: "https://travelpuzzle.com.mx/",
    nuevoId: () => `rs_${++n}`, nonce: () => `nonce-${n}`,
    enviar: async (c) => { enviados.push(c); return "<m1@resend.dev>"; },
    dejarBorrador: async (c) => { borradores.push(c); return { id: "b-1" }; },
    avisarPO: async (a, t) => { avisos.push(`${a}\n${t}`); },
    ...extra,
  };
  const filas = () => sql.prepare(`SELECT * FROM "ReservaSolicitud"`).all() as Record<string, unknown>[];
  return { deps, enviados, borradores, avisos, filas, sql };
}

describe("solicitar la reserva tras la retención (REQ-11263)", () => {
  it("REQ-11263: con reservaModo 'apagado' (como nacen los 8) no crea nada, no envía y no avisa", async () => {
    const t = armar({ reservaModo: "apagado" });
    expect(await solicitarReserva(REF, t.deps)).toBe("apagado");
    expect(t.filas()).toEqual([]);
    expect(t.enviados.length + t.borradores.length + t.avisos.length).toBe(0);
  });

  it("REQ-11263: canal portal no manda correo ni duplica el aviso de REQ-11252", async () => {
    const t = armar({ reservaModo: "directo", canal: "portal" });
    expect(await solicitarReserva(REF, t.deps)).toBe("portal");
    expect(t.filas()).toEqual([]);
    expect(t.avisos).toEqual([]);
  });

  it("REQ-11303: encendido pero sin fuente, con borrador o con canal no autorizado, no se pide nada al proveedor", async () => {
    for (const fuente of [null, { tipo: "borrador", referencia: "borrador v5 sin firmar del acuerdo", fecha: "2026-12-10", canal: "correo", correos: ["spain@exoticescapes.co.in"] },
      { tipo: "terminos", referencia: "términos de prueba que autorizan solo portal", fecha: "2026-12-10", canal: "portal", correos: [] }]) {
      const t = armar({ reservaModo: "directo", aprobadasPrevias: 5, fuente });
      expect(await solicitarReserva(REF, t.deps), JSON.stringify(fuente)).toBe("apagado");
      expect(t.filas()).toEqual([]);
      expect(t.enviados.length + t.borradores.length).toBe(0);
    }
  });

  it("REQ-11263: sin solicitud o sin proveedor del viaje, nada", async () => {
    const t = armar({ reservaModo: "directo" });
    expect(await solicitarReserva("SOL-NO-EXISTE", t.deps)).toBe("sin_solicitud");
    t.sql.prepare(`UPDATE "Trip" SET "agencyId"='otra'`).run();
    expect(await solicitarReserva(REF, t.deps)).toBe("sin_proveedor");
  });

  it("REQ-11263 (gate B): en 'aprobacion' con menos de 3 aprobadas, deja borrador para el «sí» del PO y la solicitud espera", async () => {
    const t = armar({ reservaModo: "aprobacion", aprobadasPrevias: 2 });
    expect(await solicitarReserva(REF, t.deps)).toBe("borrador");
    expect(t.enviados).toEqual([]);
    expect(t.borradores[0].subject).toBe("[TP-SOL-20261211-ABCD] Solicitud de reserva · Rajastán 8 días · Privado");
    expect(t.borradores[0].to).toEqual(["spain@exoticescapes.co.in"]);
    expect(t.borradores[0].text).toContain("https://travelpuzzle.com.mx/api/reservas-proveedor/");
    expect(t.borradores[0].text).toContain("Pasaportes: pendiente");
    expect(t.borradores[0].text).not.toMatch(/ana@example\.com|5550000000/);
    const [f] = t.filas();
    expect(f.estado).toBe("pendiente_aprobacion");
    expect(JSON.parse(f.detalle as string)).toMatchObject({ borradorId: "b-1", fecha: "2027-03-10", hora: "09:00", personas: 3, proveedor: "Exotic Escapes" });
    expect(f.tokenHash).toBeTruthy();
    expect(t.avisos[0]).toContain("espera tu «sí»");
    expect(t.avisos[0]).toContain("pasaporte");
  });

  it("REQ-11263 (gate B): sin bandeja (apagada o en «auto») no sale nada y avisa al PO", async () => {
    const t = armar({ reservaModo: "aprobacion" }, { dejarBorrador: undefined });
    expect(await solicitarReserva(REF, t.deps)).toBe("sin_bandeja");
    expect(t.filas()).toEqual([]);
    expect(t.enviados).toEqual([]);
    expect(t.avisos[0]).toContain("No salió");
  });

  it("REQ-11263: desde la 4.ª (o modo directo) sale por Resend con copia al PO y queda 'enviada' con su Message-ID; corte = 48 h", async () => {
    const t = armar({ reservaModo: "aprobacion", aprobadasPrevias: 3 });
    expect(await solicitarReserva(REF, t.deps)).toBe("enviada");
    expect(t.enviados[0].cc).toContain("adrianrodvar@travelpuzzle.com.mx");
    const [f] = t.filas();
    expect(f).toMatchObject({ estado: "enviada", messageId: "<m1@resend.dev>", enviadaAt: AHORA.toISOString(), corteAt: "2026-12-13T12:00:00.000Z" });
    // Stripe repite el aviso: no se pide dos veces.
    expect(await solicitarReserva(REF, t.deps)).toBe("duplicada");
    expect(t.enviados.length).toBe(1);
  });

  it("REQ-11263: si Resend falla, queda en 'revision' sin enlace vigente y se avisa al PO", async () => {
    const t = armar({ reservaModo: "directo" }, { enviar: async () => { throw new Error("429"); } });
    expect(await solicitarReserva(REF, t.deps)).toBe("error_envio");
    expect(t.filas()[0]).toMatchObject({ estado: "revision", tokenHash: null });
    expect(t.avisos[0]).toContain("falló el envío");
  });

  it("REQ-11263: sin tiempo antes del tour (corte en el pasado) no se pide y se avisa al PO", async () => {
    const t = armar({ reservaModo: "directo", date: "2026-12-12" });
    expect(await solicitarReserva(REF, t.deps)).toBe("sin_tiempo");
    expect(t.filas()).toEqual([]);
    expect(t.avisos[0]).toContain("ya no hay tiempo");
  });

  it("REQ-11263: sin secreto para firmar, no sale", async () => {
    const t = armar({ reservaModo: "directo" }, { secreto: "" });
    expect(await solicitarReserva(REF, t.deps)).toBe("sin_secreto");
    expect(t.enviados).toEqual([]);
  });
});
