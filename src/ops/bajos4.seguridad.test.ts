// REQ-12267: hallazgos bajos del escaneo que quedaban abiertos (F57, F58, F69, F74, F79, F96).
import { describe, expect, it } from "vitest";
import { checkWithLock, type LockStore } from "@/accounts/lib/login-lock";
import { requestPasswordLink, type PasswordDeps } from "@/trips/password";
import { candidatasPorTelefono } from "@/agente/candidatas";
import { joinWaitlist } from "@/waitlist/join";
import { moderateReview, moderationUrl, type CustomerReviewDeps, type StoredReview } from "@/reviews/customer";
import { dbDePrueba, sembrar } from "@/reservas-proveedor/prueba-db";
import { createReservasRepo } from "@/reservas-proveedor/repo";
import { solicitarReserva } from "@/reservas-proveedor/solicitar";
import { responderEnlace } from "@/reservas-proveedor/responder";
import type { Correo } from "@/proveedores/lib/correo";

const kv = (): LockStore => {
  const m = new Map<string, string>();
  return { get: async (k) => m.get(k) ?? null, put: async (k, v) => void m.set(k, v) };
};

describe("REQ-12267: bajos del escaneo, cuentas y abuso", () => {
  it("REQ-12267 F58: fallos desde otra IP no bloquean la contraseña correcta del dueño", async () => {
    const s = kv();
    for (let i = 0; i < 6; i++) await checkWithLock("a@x.mx", s, async () => false, "1.1.1.1");
    expect(await checkWithLock("a@x.mx", s, async () => true, "1.1.1.1")).toBe(false);
    expect(await checkWithLock("a@x.mx", s, async () => true, "2.2.2.2")).toBe(true);
  });

  it("REQ-12267 F58: repartido entre muchas IP la cuenta sí se bloquea", async () => {
    const s = kv();
    for (let i = 0; i < 50; i++) await checkWithLock("a@x.mx", s, async () => false, `10.0.0.${i}`);
    expect(await checkWithLock("a@x.mx", s, async () => true, "9.9.9.9")).toBe(false);
  });

  it("REQ-12267 F57: el enlace de contraseña se manda después de responder", async () => {
    let soltar!: () => void, enviado = false, fondo: Promise<unknown> | undefined;
    const d: PasswordDeps = {
      now: new Date(), secret: "s", siteUrl: "https://x.mx", despues: (p) => { fondo = p; },
      findUser: async (email) => ({ email, name: "A", role: "ADMIN", password: "h" }), savePassword: async () => {}, hash: async (p) => p,
      send: () => new Promise<void>((r) => { soltar = () => { enviado = true; r(); }; }),
    };
    expect(await requestPasswordLink("a@x.mx", d)).toBe("sent");
    expect(enviado).toBe(false);
    await new Promise((r) => setTimeout(r, 20));
    soltar();
    await fondo;
    expect(enviado).toBe(true);
  });

  it("REQ-12267 F69: la búsqueda por teléfono no se corta en las solicitudes más nuevas", async () => {
    const filas = [...Array.from({ length: 2500 }, (_, i) => ({ id: `basura${i}`, phone: "+52 55 0000 0000" })), { id: "vieja", phone: "+52 55 1234 5678" }];
    const prisma = { tripRequest: { findMany: async (q: { where?: { id: { in: string[] } }; take?: number }) => (q.where ? filas.filter((f) => q.where!.id.in.includes(f.id)) : filas.slice(0, q.take)) } };
    expect((await candidatasPorTelefono(prisma, "525512345678", { id: true, phone: true })).map((f) => (f as { id: string }).id)).toEqual(["vieja"]);
  });

  it("REQ-12267 F79: un mismo número de WhatsApp también tiene tope", async () => {
    const claves: string[] = [];
    const r = await joinWaitlist(
      { proveedor: "freetour", producto: "1", fecha: "2027-03-10", adultos: 1, menores: 0, nombre: "Ana", email: "ana@x.mx", aceptaWhatsapp: true, whatsapp: "+525512345678", idioma: "es" },
      { repo: { insert: async () => "created" }, event: async () => null, title: async () => null, now: new Date("2026-12-31"), id: () => "1",
        permitir: async (k) => { claves.push(k); return !k.startsWith("wa:"); } },
    );
    expect(r).toEqual({ ok: false, status: 409, code: "closed" });
    expect(claves[1]).toMatch(/^wa:.*5512345678$/);
  });

  it("REQ-12267 F74: el enlace de «publicar» no sirve si la reseña cambió", async () => {
    const review = { id: "r1", rate: 5, content: "Genial", displayName: "Ana P.", consent: true, status: "pending" } as StoredReview;
    const d = { secret: "s", siteUrl: "https://x.mx", now: new Date(), findReviewById: async () => review, setStatus: async () => {} } as unknown as CustomerReviewDeps;
    const exp = Date.now() + 1000;
    const u = new URL(await moderationUrl(d, review, "publish", exp));
    const q = { id: "r1", action: "publish" as const, exp, sig: u.searchParams.get("sig")! };
    expect(await moderateReview(q, d)).toBe("published");
    review.content = "otro texto";
    expect(await moderateReview(q, d)).toBe("invalid");
  });
});

describe("REQ-12267: bajos del escaneo, cambio de fecha y retención", () => {
  async function conCambio(confirmarOriginal: boolean) {
    const { db, sql } = dbDePrueba();
    sembrar(sql, { reservaModo: "directo", idioma: "es" });
    const repo = createReservasRepo(db);
    const correos: Correo[] = [];
    let n = 0;
    const pedir = (cambio?: { fecha: string; hora: string | null; endDate: string | null }) =>
      solicitarReserva("SOL-20261211-ABCD", { repo, ahora: new Date(Date.parse("2026-12-11T12:00:00.000Z") + (cambio ? 60_000 : 0)), heldAt: new Date("2026-12-11T12:00:00.000Z"), secreto: "s3creto", siteUrl: "https://x.mx",
        nuevoId: () => `rs_${++n}`, nonce: () => `n-${n}`, enviar: async (c) => { correos.push(c); return `<m${n}@resend.dev>`; }, avisarPO: async () => {} }, cambio);
    const avisos: string[] = [];
    const deps = () => ({ repo, ahora: new Date("2026-12-12T08:00:00.000Z"), secreto: "s3creto", avisarPO: async (_a: string, t: string) => void avisos.push(t) });
    const confirmar = (i: number, fecha: string) => responderEnlace(/\/api\/reservas-proveedor\/(\S+)/.exec(correos[i].text)![1],
      { numero: "EX-1", nombre: "Raj", fecha, hora: "09:00", personas: "3", precio: "si" }, deps());
    await pedir();
    if (confirmarOriginal) expect((await confirmar(0, "2027-03-10")).status).toBe(200);
    else for (const r of await repo.todasDe("SOL-20261211-ABCD")) await repo.cambiar(r.id, r.estado, { estado: "vencida", invalidarEnlace: true }, "2026-12-11T13:00:00.000Z");
    avisos.length = 0;
    await pedir({ fecha: "2027-03-12", hora: "09:00", endDate: null });
    expect((await confirmar(1, "2027-03-12")).status).toBe(200);
    return avisos.join("\n");
  }

  it("REQ-12267 F96: si la original nunca se confirmó, el aviso dice que la retención sigue sin cobrar", async () => {
    expect(await conCambio(false)).toMatch(/nunca se confirmó.*retenida/);
  });

  it("REQ-12267 F96: con la original ya confirmada, no hay ese aviso", async () => {
    expect(await conCambio(true)).not.toMatch(/retenida/);
  });
});
